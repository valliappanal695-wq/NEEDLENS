import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  clearSessionCookie,
  createSession,
  deleteSessionByHash,
  logAudit,
  requireAuth,
  requireRole,
  setSessionCookie,
  type UserRole,
} from './server/auth.ts';
import { db, verifyPassword } from './server/db.ts';
import {
  endSimulation,
  getActiveSession,
  pauseSimulation,
  resetSimulation,
  resumeSimulation,
  startSimulation,
} from './server/simulationEngine.ts';

const PORT = 3000;
const VALID_ROLES: UserRole[] = ['Doctor', 'Patient', 'Hospital Admin'];

async function bootstrap() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'needlens-carecontinuity' });
  });

  // --- AUTHENTICATION ROUTES ---
  app.post('/api/auth/login', (req, res) => {
    const { role, loginId, name, password } = req.body ?? {};
    if (
      typeof role !== 'string' ||
      typeof loginId !== 'string' ||
      typeof name !== 'string' ||
      typeof password !== 'string' ||
      !role.trim() ||
      !loginId.trim() ||
      !name.trim() ||
      !password
    ) {
      res.status(400).json({ error: 'All fields (Role, Login ID, Name, and Password) are required.' });
      return;
    }

    if (!VALID_ROLES.includes(role as UserRole)) {
      res.status(400).json({ error: 'Invalid role selected.' });
      return;
    }

    const cleanLoginId = loginId.trim().toUpperCase();
    const cleanName = name.trim();

    const user = db.prepare(`
      SELECT id, login_id, name, role, password_hash, access_description, status, created_at, last_login_at
      FROM users
      WHERE UPPER(login_id) = ?
    `).get(cleanLoginId) as {
      id: string;
      login_id: string;
      name: string;
      role: UserRole;
      password_hash: string;
      access_description: string;
      status: 'Active' | 'Disabled';
      created_at: string;
      last_login_at: string | null;
    } | undefined;

    if (!user) {
      logAudit({
        eventType: 'LOGIN_FAILED',
        actorLoginId: cleanLoginId,
        actorName: cleanName,
        actorRole: role,
        targetEntity: 'Users',
        summary: `Failed sign-in attempt: unknown Login ID "${cleanLoginId}".`,
      });
      res.status(401).json({ error: 'Invalid Login ID. Only preconfigured demo accounts are permitted.' });
      return;
    }

    if (user.status !== 'Active') {
      res.status(403).json({ error: 'This account is currently disabled by Hospital Admin.' });
      return;
    }

    if (user.role !== role) {
      logAudit({
        eventType: 'LOGIN_FAILED',
        actorUserId: user.id,
        actorLoginId: user.login_id,
        actorName: cleanName,
        actorRole: role,
        targetEntity: 'Users',
        targetId: user.id,
        summary: `Failed sign-in attempt for ${user.login_id}: selected role "${role}" does not match account role.`,
      });
      res.status(401).json({ error: `Role mismatch. Account ${user.login_id} is not registered under role "${role}".` });
      return;
    }

    if (user.name.toLowerCase() !== cleanName.toLowerCase()) {
      logAudit({
        eventType: 'LOGIN_FAILED',
        actorUserId: user.id,
        actorLoginId: user.login_id,
        actorName: cleanName,
        actorRole: role,
        targetEntity: 'Users',
        targetId: user.id,
        summary: `Failed sign-in attempt for ${user.login_id}: entered name did not match account record.`,
      });
      res.status(401).json({ error: 'Entered Name does not match the registered account holder.' });
      return;
    }

    const passwordOk = verifyPassword(password, user.password_hash);
    if (!passwordOk) {
      logAudit({
        eventType: 'LOGIN_FAILED',
        actorUserId: user.id,
        actorLoginId: user.login_id,
        actorName: user.name,
        actorRole: user.role,
        targetEntity: 'Users',
        targetId: user.id,
        summary: `Failed sign-in attempt for ${user.login_id}: invalid password.`,
      });
      res.status(401).json({ error: 'Incorrect password for the selected account.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now, user.id);

    const token = createSession(user.id);
    setSessionCookie(req, res, token);

    logAudit({
      eventType: 'LOGIN_SUCCESS',
      actorUserId: user.id,
      actorLoginId: user.login_id,
      actorName: user.name,
      actorRole: user.role,
      targetEntity: 'Users',
      targetId: user.id,
      summary: `${user.name} (${user.role}) signed in.`,
    });

    res.json({
      user: {
        id: user.id,
        login_id: user.login_id,
        name: user.name,
        role: user.role,
        access_description: user.access_description,
        status: user.status,
        last_login_at: now,
      },
    });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/logout', requireAuth, (req, res) => {
    if (req.sessionTokenHash) {
      deleteSessionByHash(req.sessionTokenHash);
    }
    clearSessionCookie(req, res);
    if (req.user) {
      logAudit({
        eventType: 'LOGOUT',
        actorUserId: req.user.id,
        actorLoginId: req.user.login_id,
        actorName: req.user.name,
        actorRole: req.user.role,
        targetEntity: 'Users',
        targetId: req.user.id,
        summary: `${req.user.name} (${req.user.role}) signed out.`,
      });
    }
    res.json({ ok: true });
  });

  // --- COMMAND CENTER & DEPARTMENTS (Doctor & Hospital Admin) ---
  app.get('/api/command-center', requireAuth, requireRole('Doctor', 'Hospital Admin'), (_req, res) => {
    const departments = db.prepare('SELECT * FROM departments ORDER BY criticality_weight DESC, name ASC').all();
    const activeSession = getActiveSession();
    const totalDepartments = departments.length;
    const normalDepartments = departments.filter((d) => d.operational_status === 'Normal').length;
    const affectedDepartments = totalDepartments - normalDepartments;
    const activeSimulatedIncidents = (db.prepare(`SELECT COUNT(*) as cnt FROM simulation_sessions WHERE status IN ('Running', 'Paused')`).get() as { cnt: number }).cnt;
    const pendingRecoveryTasks = (db.prepare(`SELECT COUNT(*) as cnt FROM recovery_tasks WHERE status != 'Completed'`).get() as { cnt: number }).cnt;
    const resolvedSimulatedIncidents = (db.prepare(`SELECT COUNT(*) as cnt FROM simulation_sessions WHERE status IN ('Completed', 'Reset')`).get() as { cnt: number }).cnt;

    res.json({
      departments,
      activeSession: activeSession ?? null,
      stats: {
        totalDepartments,
        normalDepartments,
        affectedDepartments,
        activeSimulatedIncidents,
        pendingRecoveryTasks,
        resolvedSimulatedIncidents,
      },
    });
  });

  // --- DEPENDENCY MAP (Doctor & Hospital Admin) ---
  app.get('/api/dependency-map', requireAuth, requireRole('Doctor', 'Hospital Admin'), (_req, res) => {
    const systems = db.prepare(`
      SELECT cs.*, d.name as department_name, d.operational_status as department_status
      FROM connected_systems cs
      JOIN departments d ON d.id = cs.connected_department_id
      ORDER BY cs.name ASC
    `).all();
    const dependencies = db.prepare('SELECT * FROM system_dependencies').all();
    const departments = db.prepare('SELECT id, code, name, operational_status, priority_level FROM departments').all();
    res.json({ systems, dependencies, departments });
  });

  // --- CYBER INCIDENT SIMULATOR (View: Doctor & Hospital Admin; Controls: Hospital Admin ONLY) ---
  app.get('/api/simulations', requireAuth, requireRole('Doctor', 'Hospital Admin'), (_req, res) => {
    const scenarios = db.prepare('SELECT * FROM incident_scenarios ORDER BY code ASC').all();
    const sessions = db.prepare('SELECT * FROM simulation_sessions ORDER BY started_at DESC LIMIT 25').all();
    const activeSession = getActiveSession();
    res.json({ scenarios, sessions, activeSession: activeSession ?? null });
  });

  app.post('/api/simulations/start', requireAuth, requireRole('Hospital Admin'), (req, res) => {
    const { scenarioId, notes } = req.body ?? {};
    if (typeof scenarioId !== 'string' || !scenarioId.trim()) {
      res.status(400).json({ error: 'Scenario ID is required.' });
      return;
    }
    const result = startSimulation(scenarioId.trim(), req.user!, typeof notes === 'string' ? notes : undefined);
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ sessionId: result.sessionId, activeSession: getActiveSession() });
  });

  app.post('/api/simulations/:id/pause', requireAuth, requireRole('Hospital Admin'), (req, res) => {
    const result = pauseSimulation(req.params.id, req.user!);
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, activeSession: getActiveSession() });
  });

  app.post('/api/simulations/:id/resume', requireAuth, requireRole('Hospital Admin'), (req, res) => {
    const result = resumeSimulation(req.params.id, req.user!);
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, activeSession: getActiveSession() });
  });

  app.post('/api/simulations/:id/end', requireAuth, requireRole('Hospital Admin'), (req, res) => {
    const result = endSimulation(req.params.id, req.user!);
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, activeSession: getActiveSession() });
  });

  app.post('/api/simulations/reset', requireAuth, requireRole('Hospital Admin'), (req, res) => {
    const { sessionId } = req.body ?? {};
    const result = resetSimulation(typeof sessionId === 'string' ? sessionId : undefined, req.user!);
    res.status(result.status).json({ ok: true, activeSession: null });
  });

  // --- PATIENT CARE IMPACT ANALYZER (Doctor & Hospital Admin) ---
  app.get('/api/impact-analysis', requireAuth, requireRole('Doctor', 'Hospital Admin'), (req, res) => {
    const requestedSessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : null;
    const active = getActiveSession();
    const targetSession = requestedSessionId
      ? db.prepare('SELECT * FROM simulation_sessions WHERE id = ?').get(requestedSessionId)
      : active || db.prepare('SELECT * FROM simulation_sessions ORDER BY started_at DESC LIMIT 1').get();

    const impacts = targetSession
      ? db.prepare('SELECT * FROM department_impact WHERE session_id = ? ORDER BY created_at DESC').all(String(targetSession.id))
      : [];
    const scenarios = db.prepare('SELECT * FROM incident_scenarios ORDER BY code ASC').all();
    const sessions = db.prepare('SELECT id, scenario_name, status, started_at FROM simulation_sessions ORDER BY started_at DESC LIMIT 15').all();

    res.json({ session: targetSession ?? null, impacts, scenarios, sessions });
  });

  // --- SAFE ALTERNATIVE PLANNER (Doctor & Hospital Admin) ---
  app.get('/api/safe-alternatives', requireAuth, requireRole('Doctor', 'Hospital Admin'), (_req, res) => {
    const items = db.prepare('SELECT * FROM safe_alternatives ORDER BY created_at DESC').all();
    const departments = db.prepare('SELECT id, name FROM departments ORDER BY name ASC').all();
    res.json({ items, departments });
  });

  app.post('/api/safe-alternatives', requireAuth, requireRole('Doctor', 'Hospital Admin'), (req, res) => {
    const { departmentId, category, proposedAlternative, reason, requiredStaffApproval, priority } = req.body ?? {};
    if (
      typeof departmentId !== 'string' ||
      typeof category !== 'string' ||
      typeof proposedAlternative !== 'string' ||
      typeof reason !== 'string' ||
      typeof requiredStaffApproval !== 'string' ||
      !proposedAlternative.trim() ||
      !reason.trim() ||
      !requiredStaffApproval.trim()
    ) {
      res.status(400).json({ error: 'All alternative planning fields are required.' });
      return;
    }

    const dept = db.prepare('SELECT id, name FROM departments WHERE id = ?').get(departmentId) as { id: string; name: string } | undefined;
    if (!dept) {
      res.status(404).json({ error: 'Selected department does not exist.' });
      return;
    }

    const validPriority = ['Critical', 'High', 'Medium', 'Low'].includes(priority) ? priority : 'High';
    const active = getActiveSession();
    const now = new Date().toISOString();
    const id = `saf-${crypto.randomUUID().slice(0, 10)}`;

    db.prepare(`
      INSERT INTO safe_alternatives (
        id, session_id, department_id, department_name, category, proposed_alternative,
        reason, required_staff_approval, priority, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Proposed', ?)
    `).run(
      id,
      active ? (active.id as string) : null,
      dept.id,
      dept.name,
      category.trim(),
      proposedAlternative.trim(),
      reason.trim(),
      requiredStaffApproval.trim(),
      validPriority,
      now
    );

    logAudit({
      eventType: 'SAFE_ALTERNATIVE_PROPOSED',
      actorUserId: req.user!.id,
      actorLoginId: req.user!.login_id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      targetEntity: 'SafeAlternatives',
      targetId: id,
      summary: `Proposed safe continuity alternative for ${dept.name}: "${proposedAlternative.trim().slice(0, 80)}".`,
    });

    res.status(201).json({ id });
  });

  app.patch('/api/safe-alternatives/:id', requireAuth, requireRole('Doctor', 'Hospital Admin'), (req, res) => {
    const { status } = req.body ?? {};
    const validStatuses = ['Proposed', 'Under Review', 'Approved', 'Rejected', 'Completed'];
    if (typeof status !== 'string' || !validStatuses.includes(status)) {
      res.status(400).json({ error: 'Invalid status option.' });
      return;
    }
    // Only Hospital Admin can mark Approved/Rejected/Completed; Doctors can move to Under Review
    if (req.user!.role !== 'Hospital Admin' && ['Approved', 'Rejected', 'Completed'].includes(status)) {
      res.status(403).json({ error: 'Hospital Admin approval is required to approve, reject, or complete continuity alternatives.' });
      return;
    }

    const existing = db.prepare('SELECT * FROM safe_alternatives WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Safe alternative record not found.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE safe_alternatives
      SET status = ?, reviewed_by = ?, reviewed_at = ?
      WHERE id = ?
    `).run(status, req.user!.name, now, req.params.id);

    logAudit({
      eventType: 'SAFE_ALTERNATIVE_UPDATED',
      actorUserId: req.user!.id,
      actorLoginId: req.user!.login_id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      targetEntity: 'SafeAlternatives',
      targetId: req.params.id,
      summary: `Updated safe alternative status to "${status}".`,
    });

    res.json({ ok: true });
  });

  // --- RECOVERY PRIORITY ENGINE (View: Doctor & Admin; Update: Hospital Admin ONLY) ---
  app.get('/api/recovery-tasks', requireAuth, requireRole('Doctor', 'Hospital Admin'), (_req, res) => {
    const tasks = db.prepare('SELECT * FROM recovery_tasks ORDER BY suggested_sequence ASC, priority_score DESC').all();
    res.json({ tasks });
  });

  app.patch('/api/recovery-tasks/:id', requireAuth, requireRole('Hospital Admin'), (req, res) => {
    const { status } = req.body ?? {};
    const validStatuses = ['Pending', 'In Progress', 'Completed'];
    if (typeof status !== 'string' || !validStatuses.includes(status)) {
      res.status(400).json({ error: 'Invalid recovery task status.' });
      return;
    }

    const existing = db.prepare('SELECT * FROM recovery_tasks WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Recovery task not found.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE recovery_tasks SET status = ?, updated_by = ?, updated_at = ? WHERE id = ?')
      .run(status, req.user!.name, now, req.params.id);

    logAudit({
      eventType: 'RECOVERY_TASK_UPDATED',
      actorUserId: req.user!.id,
      actorLoginId: req.user!.login_id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      targetEntity: 'RecoveryTasks',
      targetId: req.params.id,
      summary: `Updated recovery task "${String(existing.task_title)}" to "${status}".`,
    });

    res.json({ ok: true });
  });

  // --- PATIENT SAFETY ALERT CENTER (Doctor & Hospital Admin) ---
  app.get('/api/alerts', requireAuth, requireRole('Doctor', 'Hospital Admin'), (req, res) => {
    const severity = typeof req.query.severity === 'string' ? req.query.severity : '';
    const departmentId = typeof req.query.departmentId === 'string' ? req.query.departmentId : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';

    const clauses: string[] = [];
    const params: string[] = [];

    if (severity && severity !== 'All') {
      clauses.push('severity = ?');
      params.push(severity);
    }
    if (departmentId && departmentId !== 'All') {
      clauses.push('department_id = ?');
      params.push(departmentId);
    }
    if (status && status !== 'All') {
      clauses.push('status = ?');
      params.push(status);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const alerts = db.prepare(`SELECT * FROM safety_alerts ${whereSql} ORDER BY created_at DESC`).all(...params);
    const departments = db.prepare('SELECT id, name FROM departments ORDER BY name ASC').all();
    res.json({ alerts, departments });
  });

  app.post('/api/alerts/:id/acknowledge', requireAuth, requireRole('Doctor', 'Hospital Admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM safety_alerts WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE safety_alerts SET status = 'Acknowledged', acknowledged_by = ?, acknowledged_at = ?
      WHERE id = ?
    `).run(req.user!.name, now, req.params.id);

    logAudit({
      eventType: 'ALERT_ACKNOWLEDGED',
      actorUserId: req.user!.id,
      actorLoginId: req.user!.login_id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      targetEntity: 'SafetyAlerts',
      targetId: req.params.id,
      summary: `Acknowledged alert ${String(existing.alert_code)} (${String(existing.title)}).`,
    });

    res.json({ ok: true });
  });

  app.post('/api/alerts/:id/resolve', requireAuth, requireRole('Hospital Admin'), (req, res) => {
    const existing = db.prepare('SELECT * FROM safety_alerts WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE safety_alerts SET status = 'Resolved', acknowledged_by = COALESCE(acknowledged_by, ?), acknowledged_at = COALESCE(acknowledged_at, ?)
      WHERE id = ?
    `).run(req.user!.name, now, req.params.id);

    logAudit({
      eventType: 'ALERT_RESOLVED',
      actorUserId: req.user!.id,
      actorLoginId: req.user!.login_id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      targetEntity: 'SafetyAlerts',
      targetId: req.params.id,
      summary: `Resolved alert ${String(existing.alert_code)} (${String(existing.title)}).`,
    });

    res.json({ ok: true });
  });

  // --- INCIDENT AUDIT & REPORTS (Hospital Admin ONLY) ---
  app.get('/api/audit-reports', requireAuth, requireRole('Hospital Admin'), (_req, res) => {
    const logs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100').all();
    const sessions = db.prepare('SELECT * FROM simulation_sessions ORDER BY started_at DESC LIMIT 20').all();
    const departments = db.prepare('SELECT * FROM departments ORDER BY criticality_weight DESC').all();
    const impacts = db.prepare('SELECT * FROM department_impact ORDER BY created_at DESC LIMIT 50').all();
    const recoveryTasks = db.prepare('SELECT * FROM recovery_tasks ORDER BY suggested_sequence ASC').all();
    const alerts = db.prepare('SELECT * FROM safety_alerts ORDER BY created_at DESC LIMIT 50').all();
    const dependencies = db.prepare(`
      SELECT sd.*, s1.name as source_name, s2.name as target_name, d.name as department_name
      FROM system_dependencies sd
      JOIN connected_systems s1 ON s1.id = sd.source_system_id
      JOIN connected_systems s2 ON s2.id = sd.target_system_id
      JOIN departments d ON d.id = sd.department_id
    `).all();

    res.json({
      logs,
      sessions,
      departments,
      impacts,
      recoveryTasks,
      alerts,
      dependencies,
    });
  });

  app.get('/api/audit-reports/export.csv', requireAuth, requireRole('Hospital Admin'), (req, res) => {
    const logs = db.prepare('SELECT created_at, event_type, actor_login_id, actor_name, actor_role, target_entity, summary FROM audit_logs ORDER BY created_at DESC').all();
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['Timestamp', 'Event Type', 'Actor Login ID', 'Actor Name', 'Actor Role', 'Entity', 'Summary'].map(esc).join(',');
    const rows = logs.map((r) =>
      [r.created_at, r.event_type, r.actor_login_id, r.actor_name, r.actor_role, r.target_entity, r.summary].map(esc).join(',')
    );
    const csv = [header, ...rows].join('\n');

    logAudit({
      eventType: 'REPORT_EXPORTED_CSV',
      actorUserId: req.user!.id,
      actorLoginId: req.user!.login_id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      targetEntity: 'AuditLogs',
      summary: 'Exported incident audit log as CSV.',
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="needlens-carecontinuity-audit-report.csv"');
    res.send(csv);
  });

  // --- ROLE DASHBOARDS & DATA ISOLATION ---
  // Doctor Dashboard Data
  app.get('/api/doctor/dashboard', requireAuth, requireRole('Doctor', 'Hospital Admin'), (req, res) => {
    const cases = req.user!.role === 'Hospital Admin'
      ? db.prepare('SELECT * FROM patient_demo_profiles ORDER BY updated_at DESC').all()
      : db.prepare('SELECT * FROM patient_demo_profiles WHERE assigned_doctor_id = ? ORDER BY updated_at DESC').all(req.user!.id);

    const departments = db.prepare('SELECT * FROM departments ORDER BY criticality_weight DESC').all();
    const alerts = db.prepare('SELECT * FROM safety_alerts ORDER BY created_at DESC LIMIT 10').all();
    const activeSession = getActiveSession();
    const notifications = db.prepare(`
      SELECT * FROM notifications
      WHERE recipient_role = 'Doctor' OR recipient_user_id = ?
      ORDER BY created_at DESC LIMIT 12
    `).all(req.user!.id);
    const recentActivity = db.prepare(`
      SELECT * FROM audit_logs
      WHERE actor_user_id = ? OR event_type LIKE 'SIMULATION_%' OR event_type LIKE 'ALERT_%'
      ORDER BY created_at DESC LIMIT 12
    `).all(req.user!.id);

    res.json({
      cases,
      departments,
      alerts,
      activeSession: activeSession ?? null,
      notifications,
      recentActivity,
    });
  });

  // Patient Dashboard Data (Strictly isolated to own user_id!)
  app.get('/api/patient/dashboard', requireAuth, requireRole('Patient'), (req, res) => {
    const profile = db.prepare('SELECT * FROM patient_demo_profiles WHERE user_id = ?').get(req.user!.id);
    if (!profile) {
      res.status(404).json({ error: 'Synthetic patient demo profile not found.' });
      return;
    }

    const notifications = db.prepare(`
      SELECT * FROM notifications
      WHERE recipient_user_id = ?
      ORDER BY created_at DESC LIMIT 15
    `).all(req.user!.id);

    const recentActivity = db.prepare(`
      SELECT id, event_type, summary, created_at FROM audit_logs
      WHERE actor_user_id = ?
      ORDER BY created_at DESC LIMIT 10
    `).all(req.user!.id);

    // Non-alarmist general department status for the patient's own assigned department only
    const ownDepartment = db.prepare(`
      SELECT name, operational_status, last_updated_at FROM departments WHERE id = ?
    `).get(String(profile.department_id));

    res.json({
      profile,
      ownDepartment,
      notifications,
      recentActivity,
    });
  });

  // Reject any attempt by a Patient to query another patient's profile ID
  app.get('/api/patients/:id', requireAuth, (req, res) => {
    const target = db.prepare('SELECT * FROM patient_demo_profiles WHERE id = ? OR patient_code = ?')
      .get(req.params.id, req.params.id) as Record<string, unknown> | undefined;
    if (!target) {
      res.status(404).json({ error: 'Patient profile not found.' });
      return;
    }
    if (req.user!.role === 'Patient' && target.user_id !== req.user!.id) {
      logAudit({
        eventType: 'PATIENT_ISOLATION_BLOCKED',
        actorUserId: req.user!.id,
        actorLoginId: req.user!.login_id,
        actorName: req.user!.name,
        actorRole: req.user!.role,
        targetEntity: 'PatientDemoProfiles',
        targetId: req.params.id,
        summary: `Blocked Patient ${req.user!.login_id} from accessing profile ${req.params.id}.`,
      });
      res.status(403).json({ error: 'Access denied. Patients can only view their own synthetic demo profile.' });
      return;
    }
    if (req.user!.role === 'Doctor' && target.assigned_doctor_id !== req.user!.id) {
      res.status(403).json({ error: 'Access denied. Case is not assigned to your clinical roster.' });
      return;
    }
    res.json({ profile: target });
  });

  // Mark notification read (owner-checked)
  app.post('/api/notifications/:id/read', requireAuth, (req, res) => {
    const notif = db.prepare('SELECT * FROM notifications WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    if (notif.recipient_user_id && notif.recipient_user_id !== req.user!.id && req.user!.role !== 'Hospital Admin') {
      res.status(403).json({ error: 'Cannot modify another user’s notification.' });
      return;
    }
    if (!notif.recipient_user_id && notif.recipient_role !== req.user!.role && req.user!.role !== 'Hospital Admin') {
      res.status(403).json({ error: 'Cannot modify notifications for another role.' });
      return;
    }
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // --- ADMIN DEMO ACCOUNT MANAGEMENT (Hospital Admin ONLY) ---
  app.get('/api/admin/users', requireAuth, requireRole('Hospital Admin'), (_req, res) => {
    const users = db.prepare(`
      SELECT id, login_id, name, role, access_description, status, created_at, last_login_at
      FROM users ORDER BY role ASC, login_id ASC
    `).all();
    res.json({ users });
  });

  app.patch('/api/admin/users/:id/status', requireAuth, requireRole('Hospital Admin'), (req, res) => {
    const { status } = req.body ?? {};
    if (status !== 'Active' && status !== 'Disabled') {
      res.status(400).json({ error: 'Status must be Active or Disabled.' });
      return;
    }
    const target = db.prepare('SELECT id, login_id, role FROM users WHERE id = ?').get(req.params.id) as { id: string; login_id: string; role: string } | undefined;
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    if (target.id === req.user!.id && status === 'Disabled') {
      res.status(400).json({ error: 'Cannot disable your own active Hospital Admin session.' });
      return;
    }
    db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, req.params.id);
    logAudit({
      eventType: 'ADMIN_USER_STATUS_CHANGED',
      actorUserId: req.user!.id,
      actorLoginId: req.user!.login_id,
      actorName: req.user!.name,
      actorRole: req.user!.role,
      targetEntity: 'Users',
      targetId: target.id,
      summary: `Set account ${target.login_id} status to ${status}.`,
    });
    res.json({ ok: true });
  });

  // Catch-all for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Mount Vite middleware in dev or serve dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEEDLENS – CARECONTINUITY server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
