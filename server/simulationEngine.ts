import crypto from 'node:crypto';
import type { AuthUser } from './auth.ts';
import { logAudit } from './auth.ts';
import { db } from './db.ts';

interface ScenarioRow {
  id: string;
  code: string;
  name: string;
  description: string;
  affected_systems_json: string;
  affected_departments_json: string;
  simulated_severity: 'Low' | 'Moderate' | 'High' | 'Critical';
  possible_consequences_json: string;
  recommended_steps_json: string;
}

interface DepartmentRow {
  id: string;
  code: string;
  name: string;
  criticality_weight: number;
  operational_status: string;
  priority_level: string;
}

interface SystemRow {
  id: string;
  code: string;
  name: string;
  connected_department_id: string;
}

interface DependencyRow {
  source_system_id: string;
  target_system_id: string;
  department_id: string;
}

function nextAlertCode(): string {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM safety_alerts').get() as { cnt: number };
  const num = 1001 + row.cnt + Math.floor(Math.random() * 10);
  return `ALT-${num}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export function getActiveSession() {
  return db.prepare(`
    SELECT * FROM simulation_sessions
    WHERE status IN ('Running', 'Paused')
    ORDER BY started_at DESC
    LIMIT 1
  `).get() as Record<string, unknown> | undefined;
}

function restoreBaselineSystemsAndDepartments(now: string) {
  db.prepare(`
    UPDATE connected_systems
    SET operational_status = 'Normal', updated_at = ?
  `).run(now);

  db.prepare(`
    UPDATE departments
    SET operational_status = 'Normal',
        simulated_incident_status = 'Baseline Readiness',
        dependency_status = 'Nominal',
        last_updated_at = ?
  `).run(now);
}

export function startSimulation(scenarioId: string, actor: AuthUser, notes?: string) {
  const existing = getActiveSession();
  if (existing) {
    return {
      error: 'An active simulation is already running or paused. End or reset the current simulation before starting another.',
      status: 409 as const,
    };
  }

  const scenario = db.prepare('SELECT * FROM incident_scenarios WHERE id = ?').get(scenarioId) as ScenarioRow | undefined;
  if (!scenario) {
    return { error: 'Selected incident scenario was not found.', status: 404 as const };
  }

  const now = new Date().toISOString();
  const sessionId = `sim-${crypto.randomUUID().slice(0, 10)}`;
  const affectedSysIds: string[] = JSON.parse(scenario.affected_systems_json);
  const affectedDeptIds: string[] = JSON.parse(scenario.affected_departments_json);
  const consequences: string[] = JSON.parse(scenario.possible_consequences_json);

  // 1. Create SimulationSession
  db.prepare(`
    INSERT INTO simulation_sessions (
      id, scenario_id, scenario_name, status, initiated_by_user_id, initiated_by_name, started_at, notes
    ) VALUES (?, ?, ?, 'Running', ?, ?, ?, ?)
  `).run(
    sessionId,
    scenario.id,
    scenario.name,
    actor.id,
    actor.name,
    now,
    notes?.trim() || `Simulated ${scenario.name} initiated for continuity planning.`
  );

  // 2. Update Connected Systems (Direct -> Disrupted, Downstream dependents -> Warning)
  const allSystems = db.prepare('SELECT * FROM connected_systems').all() as unknown as SystemRow[];
  const allDeps = db.prepare('SELECT * FROM system_dependencies').all() as unknown as DependencyRow[];
  const allDepts = db.prepare('SELECT * FROM departments').all() as unknown as DepartmentRow[];

  const disruptedSet = new Set(affectedSysIds);
  const warningSet = new Set<string>();

  for (const dep of allDeps) {
    if (disruptedSet.has(dep.source_system_id) && !disruptedSet.has(dep.target_system_id)) {
      warningSet.add(dep.target_system_id);
    }
  }

  const updateSysStmt = db.prepare('UPDATE connected_systems SET operational_status = ?, updated_at = ? WHERE id = ?');
  for (const sys of allSystems) {
    const status = disruptedSet.has(sys.id)
      ? 'Disrupted'
      : warningSet.has(sys.id)
        ? 'Warning'
        : 'Normal';
    updateSysStmt.run(status, now, sys.id);
  }

  // 3. Update Departments
  const affectedDeptSet = new Set(affectedDeptIds);
  const indirectlyAffectedDepts = new Set<string>();
  for (const sys of allSystems) {
    if (warningSet.has(sys.id)) {
      indirectlyAffectedDepts.add(sys.connected_department_id);
    }
  }

  const deptStatusForDirect =
    scenario.simulated_severity === 'Critical'
      ? 'Critical'
      : scenario.simulated_severity === 'High'
        ? 'At Risk'
        : 'Warning';

  const updateDeptStmt = db.prepare(`
    UPDATE departments
    SET operational_status = ?, simulated_incident_status = ?, dependency_status = ?, last_updated_at = ?
    WHERE id = ?
  `);

  for (const dept of allDepts) {
    if (affectedDeptSet.has(dept.id)) {
      const opStatus =
        scenario.simulated_severity === 'Critical' && dept.criticality_weight >= 9
          ? 'Critical'
          : deptStatusForDirect;
      updateDeptStmt.run(opStatus, `Simulated: ${scenario.name}`, 'Disrupted', now, dept.id);
    } else if (indirectlyAffectedDepts.has(dept.id)) {
      updateDeptStmt.run('Warning', `Dependency Impact: ${scenario.name}`, 'Degraded', now, dept.id);
    } else {
      updateDeptStmt.run('Normal', 'Baseline Readiness', 'Nominal', now, dept.id);
    }
  }

  // 4. Rule-Based Patient Care Impact Analyzer
  const insertImpact = db.prepare(`
    INSERT INTO department_impact (
      id, session_id, department_id, department_name, affected_systems_json,
      potential_operational_impact, impact_level, department_priority, assessment_explanation,
      is_simulated_label, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Simulated Operational Impact', ?)
  `);

  for (const dept of allDepts) {
    const deptSystems = allSystems.filter((s) => s.connected_department_id === dept.id);
    const impactedSysNames = deptSystems
      .filter((s) => disruptedSet.has(s.id) || warningSet.has(s.id))
      .map((s) => s.name);

    const isDirect = affectedDeptSet.has(dept.id);
    const isIndirect = !isDirect && indirectlyAffectedDepts.has(dept.id);

    let impactLevel: 'Low' | 'Moderate' | 'High' | 'Critical' = 'Low';
    if (isDirect) {
      if (scenario.simulated_severity === 'Critical' || dept.criticality_weight >= 10 && scenario.simulated_severity === 'High') {
        impactLevel = 'Critical';
      } else if (scenario.simulated_severity === 'High' || dept.criticality_weight >= 8) {
        impactLevel = 'High';
      } else {
        impactLevel = 'Moderate';
      }
    } else if (isIndirect) {
      impactLevel = 'Moderate';
    }

    const potentialImpact = isDirect
      ? `${consequences[0] || 'Digital clinical workflow slowdown requiring downtime procedure verification.'}`
      : isIndirect
        ? 'Upstream system degradation may delay cross-department synchronization.'
        : 'No direct system dependency interruption detected; continue routine readiness monitoring.';

    const explanation = isDirect
      ? `Rule match: ${dept.name} (criticality weight ${dept.criticality_weight}/10) is directly linked to ${scenario.name} with ${scenario.simulated_severity} simulated severity. Requires authorized human review of downtime procedures.`
      : isIndirect
        ? `Rule match: Indirect dependency warning via upstream systems (${impactedSysNames.join(', ') || 'shared network links'}).`
        : `Rule match: Isolated from primary scenario scope under current simulation parameters.`;

    insertImpact.run(
      `imp-${crypto.randomUUID().slice(0, 10)}`,
      sessionId,
      dept.id,
      dept.name,
      JSON.stringify(impactedSysNames.length > 0 ? impactedSysNames : ['No direct system outage']),
      potentialImpact,
      impactLevel,
      dept.priority_level,
      explanation,
      now
    );
  }

  // 5. Rule-Based Recovery Priority Engine
  const severityPoints: Record<string, number> = {
    Critical: 25,
    High: 18,
    Moderate: 12,
    Low: 6,
  };

  const recoveryCandidates = allDepts
    .filter((d) => affectedDeptSet.has(d.id) || indirectlyAffectedDepts.has(d.id))
    .map((dept) => {
      const deptSystems = allSystems.filter((s) => s.connected_department_id === dept.id);
      const dependentCount = allDeps.filter(
        (edge) =>
          deptSystems.some((s) => s.id === edge.source_system_id || s.id === edge.target_system_id)
      ).length;
      const hasCoreInfra = deptSystems.some((s) => ['sys-net', 'sys-his', 'sys-ehr'].includes(s.id)) ? 10 : 0;
      const rawScore = Math.min(
        100,
        dept.criticality_weight * 4 +
          Math.min(25, dependentCount * 5) +
          (severityPoints[scenario.simulated_severity] || 12) +
          hasCoreInfra
      );
      const priorityCategory: 'Critical' | 'High' | 'Medium' | 'Low' =
        rawScore >= 85 ? 'Critical' : rawScore >= 65 ? 'High' : rawScore >= 45 ? 'Medium' : 'Low';

      return {
        dept,
        deptSystems,
        dependentCount,
        hasCoreInfra,
        score: rawScore,
        priorityCategory,
      };
    })
    .sort((a, b) => b.score - a.score);

  const insertTask = db.prepare(`
    INSERT INTO recovery_tasks (
      id, session_id, task_title, department_id, department_name, priority_score, priority_category,
      related_systems_json, dependencies_text, suggested_sequence, priority_rationale, status,
      updated_by, updated_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?)
  `);

  recoveryCandidates.forEach((item, idx) => {
    const sysNames = item.deptSystems.map((s) => s.name);
    const depsText =
      item.hasCoreInfra > 0
        ? 'Prerequisite: Verify Network Services & Identity Directory before restoring clinical endpoints.'
        : 'Prerequisite: Confirm Network Services & EHR sync stability before resuming automated queues.';
    const rationale =
      `Score ${item.score}/100 (Simulation aid only, not clinically validated): ` +
      `Department criticality (${item.dept.criticality_weight}/10) + ${item.dependentCount} dependency links + ` +
      `${scenario.simulated_severity} incident severity${item.hasCoreInfra > 0 ? ' + core infrastructure prerequisite' : ''}.`;

    insertTask.run(
      `tsk-${crypto.randomUUID().slice(0, 10)}`,
      sessionId,
      `Validate & restore ${item.dept.name} continuity systems`,
      item.dept.id,
      item.dept.name,
      item.score,
      item.priorityCategory,
      JSON.stringify(sysNames),
      depsText,
      idx + 1,
      rationale,
      actor.name,
      now,
      now
    );
  });

  // 6. Safe Alternative Planner Proposals
  const safeTemplates: Record<string, { category: string; alternative: string; reason: string; approval: string }> = {
    'dept-ed': {
      category: 'Approved Downtime Documentation',
      alternative: 'Deploy pre-numbered paper triage packets and manual whiteboard patient tracking',
      reason: 'Maintains acute intake continuity without digital EHR/HIS dependency during simulated outage.',
      approval: 'Emergency Duty Physician & Charge Nurse',
    },
    'dept-icu': {
      category: 'Manual Coordination Workflow',
      alternative: 'Switch to local bedside monitor thresholds with 15-minute manual nursing flowsheets',
      reason: 'Ensures continuous observation while centralized telemetry aggregation is simulated offline.',
      approval: 'ICU Attending Physician & Nursing Supervisor',
    },
    'dept-ot': {
      category: 'Department-Level Escalation',
      alternative: 'Transition surgical scheduling to manual suite ledger and verbal pre-op timeout checklist',
      reason: 'Preserves coordinated theatre turnover when Operation Theatre Scheduling System is unavailable.',
      approval: 'Chief of Surgery & Theatre Coordinator',
    },
    'dept-lab': {
      category: 'Authorized Communication Alternative',
      alternative: 'Use sequential paper specimen requisitions with dedicated STAT runner & readback confirmation',
      reason: 'Prevents sample misrouting when Laboratory Information System barcode queues are offline.',
      approval: 'Laboratory Director & Duty Pathologist',
    },
    'dept-rad': {
      category: 'Approved Downtime Documentation',
      alternative: 'Log urgent imaging requests in manual intake register with local console review notes',
      reason: 'Maintains trauma and urgent diagnostic turnaround during Radiology system interruption.',
      approval: 'Lead Radiologist & Imaging Supervisor',
    },
    'dept-pharm': {
      category: 'Approved Backup & Safety Verification',
      alternative: 'Activate paper medication order forms with mandatory dual-pharmacist allergy check',
      reason: 'Sustains safe medication verification while Pharmacy Information System queues recover.',
      approval: 'Chief Pharmacist & Duty Clinician',
    },
  };

  const insertAlt = db.prepare(`
    INSERT INTO safe_alternatives (
      id, session_id, department_id, department_name, category, proposed_alternative,
      reason, required_staff_approval, priority, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Proposed', ?)
  `);

  for (const deptId of affectedDeptIds) {
    const dept = allDepts.find((d) => d.id === deptId);
    const tpl = safeTemplates[deptId];
    if (dept && tpl) {
      insertAlt.run(
        `saf-${crypto.randomUUID().slice(0, 10)}`,
        sessionId,
        dept.id,
        dept.name,
        tpl.category,
        tpl.alternative,
        tpl.reason,
        tpl.approval,
        dept.priority_level,
        now
      );
    }
  }

  // 7. Safety Alerts
  const insertAlert = db.prepare(`
    INSERT INTO safety_alerts (
      id, alert_code, session_id, alert_type, title, description,
      department_id, department_name, severity, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', ?)
  `);

  const primaryDept = allDepts.find((d) => d.id === affectedDeptIds[0]) || allDepts[0];
  insertAlert.run(
    `alt-${crypto.randomUUID().slice(0, 10)}`,
    nextAlertCode(),
    sessionId,
    scenario.simulated_severity === 'Critical' ? 'Critical Incident Alert' : 'Department Disruption Alert',
    `Simulated ${scenario.name} Active`,
    `${scenario.description} Human review required for all continuity planning actions.`,
    primaryDept.id,
    primaryDept.name,
    scenario.simulated_severity,
    now
  );

  if (warningSet.size > 0) {
    const firstWarnSys = allSystems.find((s) => warningSet.has(s.id));
    const warnDept = allDepts.find((d) => d.id === firstWarnSys?.connected_department_id) || primaryDept;
    insertAlert.run(
      `alt-${crypto.randomUUID().slice(0, 10)}`,
      nextAlertCode(),
      sessionId,
      'System Dependency Warning',
      `Downstream Dependency Degradation Detected`,
      `${warningSet.size} connected system(s) entered degraded dependency state following ${scenario.name}.`,
      warnDept.id,
      warnDept.name,
      'High',
      now
    );
  }

  insertAlert.run(
    `alt-${crypto.randomUUID().slice(0, 10)}`,
    nextAlertCode(),
    sessionId,
    'Recovery Pending Alert',
    `${recoveryCandidates.length} Prioritized Recovery Tasks Queued`,
    `Recovery Priority Engine generated ${recoveryCandidates.length} ordered restoration tasks awaiting admin tracking.`,
    primaryDept.id,
    primaryDept.name,
    scenario.simulated_severity === 'Critical' ? 'High' : 'Moderate',
    now
  );

  // 8. Role-scoped Notifications
  const insertNotif = db.prepare(`
    INSERT INTO notifications (id, recipient_user_id, recipient_role, title, message, severity, related_department, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `);

  insertNotif.run(
    `not-${crypto.randomUUID().slice(0, 10)}`,
    null,
    'Doctor',
    `Simulation Alert: ${scenario.name}`,
    `Simulated incident active across ${affectedDeptIds.length} department(s). Review downtime procedures and safety alerts.`,
    scenario.simulated_severity === 'Low' ? 'Info' : scenario.simulated_severity,
    primaryDept.name,
    now
  );

  insertNotif.run(
    `not-${crypto.randomUUID().slice(0, 10)}`,
    null,
    'Hospital Admin',
    `Simulation Running: ${scenario.name}`,
    `Command center updated. ${recoveryCandidates.length} recovery tasks and continuity alternatives generated.`,
    scenario.simulated_severity === 'Low' ? 'Info' : scenario.simulated_severity,
    primaryDept.name,
    now
  );

  // Patient notification ONLY if Karthik's department (dept-ed) is in affected or indirectly affected scope
  if (affectedDeptSet.has('dept-ed') || indirectlyAffectedDepts.has('dept-ed')) {
    insertNotif.run(
      `not-${crypto.randomUUID().slice(0, 10)}`,
      'usr-pat-001',
      'Patient',
      'Hospital Continuity Exercise Update (Simulated)',
      'An educational downtime simulation is active in Emergency Department. Standard backup documentation workflows are active for your demo profile.',
      'Info',
      'Emergency Department',
      now
    );
  }

  // 9. Audit Log
  logAudit({
    eventType: 'SIMULATION_STARTED',
    actorUserId: actor.id,
    actorLoginId: actor.login_id,
    actorName: actor.name,
    actorRole: actor.role,
    targetEntity: 'SimulationSessions',
    targetId: sessionId,
    summary: `Started simulation "${scenario.name}" (${scenario.simulated_severity}).`,
    details: {
      scenarioId: scenario.id,
      affectedDepartments: affectedDeptIds.length,
      disruptedSystems: affectedSysIds.length,
      recoveryTasksCreated: recoveryCandidates.length,
    },
  });

  return { sessionId, status: 201 as const };
}

export function pauseSimulation(sessionId: string, actor: AuthUser) {
  const session = db.prepare('SELECT * FROM simulation_sessions WHERE id = ?').get(sessionId) as Record<string, unknown> | undefined;
  if (!session) return { error: 'Simulation session not found.', status: 404 as const };
  if (session.status !== 'Running') return { error: 'Only a running simulation can be paused.', status: 400 as const };

  const now = new Date().toISOString();
  db.prepare(`UPDATE simulation_sessions SET status = 'Paused', paused_at = ? WHERE id = ?`).run(now, sessionId);

  logAudit({
    eventType: 'SIMULATION_PAUSED',
    actorUserId: actor.id,
    actorLoginId: actor.login_id,
    actorName: actor.name,
    actorRole: actor.role,
    targetEntity: 'SimulationSessions',
    targetId: sessionId,
    summary: `Paused simulation "${String(session.scenario_name)}".`,
  });

  return { ok: true, status: 200 as const };
}

export function resumeSimulation(sessionId: string, actor: AuthUser) {
  const session = db.prepare('SELECT * FROM simulation_sessions WHERE id = ?').get(sessionId) as Record<string, unknown> | undefined;
  if (!session) return { error: 'Simulation session not found.', status: 404 as const };
  if (session.status !== 'Paused') return { error: 'Only a paused simulation can be resumed.', status: 400 as const };

  const now = new Date().toISOString();
  db.prepare(`UPDATE simulation_sessions SET status = 'Running', resumed_at = ? WHERE id = ?`).run(now, sessionId);

  logAudit({
    eventType: 'SIMULATION_RESUMED',
    actorUserId: actor.id,
    actorLoginId: actor.login_id,
    actorName: actor.name,
    actorRole: actor.role,
    targetEntity: 'SimulationSessions',
    targetId: sessionId,
    summary: `Resumed simulation "${String(session.scenario_name)}".`,
  });

  return { ok: true, status: 200 as const };
}

export function resetSimulation(sessionId: string | undefined, actor: AuthUser) {
  const now = new Date().toISOString();
  const target = sessionId
    ? (db.prepare('SELECT * FROM simulation_sessions WHERE id = ?').get(sessionId) as Record<string, unknown> | undefined)
    : getActiveSession();

  if (target && (target.status === 'Running' || target.status === 'Paused')) {
    db.prepare(`UPDATE simulation_sessions SET status = 'Reset', ended_at = ? WHERE id = ?`).run(now, target.id as string);
    db.prepare(`UPDATE safety_alerts SET status = 'Resolved', acknowledged_by = COALESCE(acknowledged_by, ?), acknowledged_at = COALESCE(acknowledged_at, ?) WHERE session_id = ? AND status != 'Resolved'`)
      .run(actor.name, now, target.id as string);
  }

  restoreBaselineSystemsAndDepartments(now);

  logAudit({
    eventType: 'SIMULATION_RESET',
    actorUserId: actor.id,
    actorLoginId: actor.login_id,
    actorName: actor.name,
    actorRole: actor.role,
    targetEntity: 'SimulationSessions',
    targetId: (target?.id as string) || null,
    summary: 'Reset simulation environment to baseline hospital readiness.',
  });

  return { ok: true, status: 200 as const };
}

export function endSimulation(sessionId: string, actor: AuthUser) {
  const session = db.prepare('SELECT * FROM simulation_sessions WHERE id = ?').get(sessionId) as Record<string, unknown> | undefined;
  if (!session) return { error: 'Simulation session not found.', status: 404 as const };
  if (session.status !== 'Running' && session.status !== 'Paused') {
    return { error: 'Simulation session is already ended.', status: 400 as const };
  }

  const now = new Date().toISOString();
  db.prepare(`UPDATE simulation_sessions SET status = 'Completed', ended_at = ? WHERE id = ?`).run(now, sessionId);
  restoreBaselineSystemsAndDepartments(now);

  // Create Simulation Completion Alert
  db.prepare(`
    INSERT INTO safety_alerts (
      id, alert_code, session_id, alert_type, title, description,
      department_id, department_name, severity, status, created_at
    ) VALUES (?, ?, ?, 'Simulation Completion Alert', ?, ?, 'dept-ed', 'Emergency Department', 'Low', 'New', ?)
  `).run(
    `alt-${crypto.randomUUID().slice(0, 10)}`,
    nextAlertCode(),
    sessionId,
    `Simulation Completed: ${String(session.scenario_name)}`,
    `Simulation session ${sessionId} ended. Historical impact analysis, recovery tasks, and audit events have been preserved.`,
    now
  );

  logAudit({
    eventType: 'SIMULATION_COMPLETED',
    actorUserId: actor.id,
    actorLoginId: actor.login_id,
    actorName: actor.name,
    actorRole: actor.role,
    targetEntity: 'SimulationSessions',
    targetId: sessionId,
    summary: `Ended and archived simulation "${String(session.scenario_name)}".`,
  });

  return { ok: true, status: 200 as const };
}
