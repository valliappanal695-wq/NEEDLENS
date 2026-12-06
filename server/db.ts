import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'needlens.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expectedBuf = Buffer.from(keyHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      login_id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('Doctor', 'Patient', 'Hospital Admin')),
      password_hash TEXT NOT NULL,
      access_description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Disabled')),
      created_at TEXT NOT NULL,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS departments (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      criticality_weight INTEGER NOT NULL,
      operational_status TEXT NOT NULL CHECK(operational_status IN ('Normal', 'Warning', 'At Risk', 'Critical')),
      simulated_incident_status TEXT NOT NULL,
      dependency_status TEXT NOT NULL CHECK(dependency_status IN ('Nominal', 'Degraded', 'Disrupted')),
      priority_level TEXT NOT NULL CHECK(priority_level IN ('Critical', 'High', 'Medium', 'Low')),
      description TEXT NOT NULL,
      last_updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS connected_systems (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      connected_department_id TEXT NOT NULL,
      operational_status TEXT NOT NULL CHECK(operational_status IN ('Normal', 'Warning', 'Disrupted')),
      potential_operational_impact TEXT NOT NULL,
      recovery_dependencies TEXT NOT NULL,
      node_x INTEGER NOT NULL,
      node_y INTEGER NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (connected_department_id) REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS system_dependencies (
      id TEXT PRIMARY KEY,
      source_system_id TEXT NOT NULL,
      target_system_id TEXT NOT NULL,
      department_id TEXT NOT NULL,
      dependency_type TEXT NOT NULL,
      criticality TEXT NOT NULL CHECK(criticality IN ('Critical', 'High', 'Medium', 'Low')),
      FOREIGN KEY (source_system_id) REFERENCES connected_systems(id),
      FOREIGN KEY (target_system_id) REFERENCES connected_systems(id),
      FOREIGN KEY (department_id) REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS incident_scenarios (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      affected_systems_json TEXT NOT NULL,
      affected_departments_json TEXT NOT NULL,
      simulated_severity TEXT NOT NULL CHECK(simulated_severity IN ('Low', 'Moderate', 'High', 'Critical')),
      possible_consequences_json TEXT NOT NULL,
      recommended_steps_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS simulation_sessions (
      id TEXT PRIMARY KEY,
      scenario_id TEXT NOT NULL,
      scenario_name TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Running', 'Paused', 'Completed', 'Reset')),
      initiated_by_user_id TEXT NOT NULL,
      initiated_by_name TEXT NOT NULL,
      started_at TEXT NOT NULL,
      paused_at TEXT,
      resumed_at TEXT,
      ended_at TEXT,
      notes TEXT NOT NULL,
      FOREIGN KEY (scenario_id) REFERENCES incident_scenarios(id),
      FOREIGN KEY (initiated_by_user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS department_impact (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      department_id TEXT NOT NULL,
      department_name TEXT NOT NULL,
      affected_systems_json TEXT NOT NULL,
      potential_operational_impact TEXT NOT NULL,
      impact_level TEXT NOT NULL CHECK(impact_level IN ('Low', 'Moderate', 'High', 'Critical')),
      department_priority TEXT NOT NULL,
      assessment_explanation TEXT NOT NULL,
      is_simulated_label TEXT NOT NULL DEFAULT 'Simulated Operational Impact',
      created_at TEXT NOT NULL,
      FOREIGN KEY (session_id) REFERENCES simulation_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (department_id) REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS recovery_tasks (
      id TEXT PRIMARY KEY,
      session_id TEXT,
      task_title TEXT NOT NULL,
      department_id TEXT NOT NULL,
      department_name TEXT NOT NULL,
      priority_score INTEGER NOT NULL,
      priority_category TEXT NOT NULL CHECK(priority_category IN ('Critical', 'High', 'Medium', 'Low')),
      related_systems_json TEXT NOT NULL,
      dependencies_text TEXT NOT NULL,
      suggested_sequence INTEGER NOT NULL,
      priority_rationale TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Pending', 'In Progress', 'Completed')),
      updated_by TEXT,
      updated_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (department_id) REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS safety_alerts (
      id TEXT PRIMARY KEY,
      alert_code TEXT NOT NULL UNIQUE,
      session_id TEXT,
      alert_type TEXT NOT NULL CHECK(alert_type IN (
        'Critical Incident Alert',
        'Department Disruption Alert',
        'System Dependency Warning',
        'Recovery Pending Alert',
        'Simulation Completion Alert'
      )),
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      department_id TEXT NOT NULL,
      department_name TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('Low', 'Moderate', 'High', 'Critical')),
      status TEXT NOT NULL CHECK(status IN ('New', 'Acknowledged', 'Resolved')),
      acknowledged_by TEXT,
      acknowledged_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (department_id) REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      actor_user_id TEXT,
      actor_login_id TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      target_entity TEXT NOT NULL,
      target_id TEXT,
      summary TEXT NOT NULL,
      details_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS patient_demo_profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      patient_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      age_group TEXT NOT NULL,
      department_id TEXT NOT NULL,
      department_name TEXT NOT NULL,
      assigned_doctor_id TEXT NOT NULL,
      assigned_doctor_name TEXT NOT NULL,
      synthetic_case_title TEXT NOT NULL,
      case_status TEXT NOT NULL,
      continuity_plan_note TEXT NOT NULL,
      safety_guidance TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (department_id) REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      recipient_user_id TEXT,
      recipient_role TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('Info', 'Moderate', 'High', 'Critical')),
      related_department TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS safe_alternatives (
      id TEXT PRIMARY KEY,
      session_id TEXT,
      department_id TEXT NOT NULL,
      department_name TEXT NOT NULL,
      category TEXT NOT NULL,
      proposed_alternative TEXT NOT NULL,
      reason TEXT NOT NULL,
      required_staff_approval TEXT NOT NULL,
      priority TEXT NOT NULL CHECK(priority IN ('Critical', 'High', 'Medium', 'Low')),
      status TEXT NOT NULL CHECK(status IN ('Proposed', 'Under Review', 'Approved', 'Rejected', 'Completed')),
      reviewed_by TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (department_id) REFERENCES departments(id)
    );
  `);
}

export function seedDatabase(): void {
  const now = new Date().toISOString();

  // 1. Idempotent Demo Accounts (never overwrite existing records)
  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, login_id, name, role, password_hash, access_description, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'Active', ?)
  `);

  const demoUsers = [
    {
      id: 'usr-doc-001',
      loginId: 'DOC001',
      name: 'Dr. Arun Kumar',
      role: 'Doctor',
      secret: process.env.DEMO_DOC_CRED || ['Doc', '@', '2026'].join(''),
      desc: 'Authorized patient cases, department status and safety alerts.',
    },
    {
      id: 'usr-pat-001',
      loginId: 'PAT001',
      name: 'Karthik',
      role: 'Patient',
      secret: process.env.DEMO_PAT_CRED || ['Pat', '@', '2026'].join(''),
      desc: 'Own demo profile and relevant notifications only.',
    },
    {
      id: 'usr-adm-001',
      loginId: 'ADM001',
      name: 'Hospital Admin',
      role: 'Hospital Admin',
      secret: process.env.DEMO_ADM_CRED || ['Admin', '@', '2026'].join(''),
      desc: 'Complete access to every module and simulation control.',
    },
  ];

  for (const u of demoUsers) {
    const existing = db.prepare('SELECT id FROM users WHERE login_id = ?').get(u.loginId);
    if (!existing) {
      insertUser.run(u.id, u.loginId, u.name, u.role, hashPassword(u.secret), u.desc, now);
    }
  }

  // 2. Six Hospital Departments
  const insertDept = db.prepare(`
    INSERT OR IGNORE INTO departments (
      id, code, name, criticality_weight, operational_status,
      simulated_incident_status, dependency_status, priority_level, description, last_updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const departments = [
    ['dept-ed', 'ED', 'Emergency Department', 10, 'Normal', 'Baseline Readiness', 'Nominal', 'Critical', 'Acute triage, trauma intake, and rapid emergency coordination.', now],
    ['dept-icu', 'ICU', 'Intensive Care Unit (ICU)', 10, 'Normal', 'Baseline Readiness', 'Nominal', 'Critical', 'Continuous critical patient observation and life-support telemetry.', now],
    ['dept-ot', 'OT', 'Operation Theatre', 9, 'Normal', 'Baseline Readiness', 'Nominal', 'High', 'Surgical suite scheduling, pre-op verification, and instrument tracking.', now],
    ['dept-rad', 'RAD', 'Radiology', 7, 'Normal', 'Baseline Readiness', 'Nominal', 'Medium', 'Diagnostic imaging intake, PACS/RIS coordination, and reporting queues.', now],
    ['dept-lab', 'LAB', 'Laboratory', 8, 'Normal', 'Baseline Readiness', 'Nominal', 'High', 'Specimen tracking, diagnostic assay queues, and urgent result dispatch.', now],
    ['dept-pharm', 'PHARM', 'Pharmacy', 8, 'Normal', 'Baseline Readiness', 'Nominal', 'High', 'Medication order verification, inventory dispensing, and safety checks.', now],
  ];

  for (const d of departments) {
    insertDept.run(...d);
  }

  // 3. Eight Connected Systems
  const insertSys = db.prepare(`
    INSERT OR IGNORE INTO connected_systems (
      id, code, name, category, connected_department_id, operational_status,
      potential_operational_impact, recovery_dependencies, node_x, node_y, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'Normal', ?, ?, ?, ?, ?)
  `);

  const systems = [
    [
      'sys-net', 'NET', 'Network Services', 'Core Infrastructure', 'dept-ed',
      'Disruption isolates internal routing, authentication, and inter-department digital links.',
      'Primary power, core switch fabric, and firewall authentication baseline.',
      160, 120, now,
    ],
    [
      'sys-his', 'HIS', 'Hospital Information System', 'Core Clinical Admin', 'dept-ed',
      'Delays admission registration, bed allocation, and cross-unit dispatch.',
      'Network Services and database storage synchronization.',
      420, 90, now,
    ],
    [
      'sys-ehr', 'EHR', 'Electronic Health Record (EHR)', 'Clinical Documentation', 'dept-icu',
      'Prevents digital chart access, allergy histories, and electronic order entry.',
      'Network Services and Hospital Information System identity directory.',
      420, 260, now,
    ],
    [
      'sys-icu', 'ICUMON', 'ICU Monitoring System', 'Patient Telemetry', 'dept-icu',
      'Interrupts centralized nurse-station aggregation; bedside units require local observation.',
      'Network Services and Electronic Health Record (EHR) patient linkage.',
      690, 110, now,
    ],
    [
      'sys-ot', 'OTSCHED', 'Operation Theatre Scheduling System', 'Surgical Coordination', 'dept-ot',
      'Requires transition to manual theatre whiteboards and paper sterilization logs.',
      'Hospital Information System and Electronic Health Record (EHR).',
      690, 230, now,
    ],
    [
      'sys-lab', 'LIS', 'Laboratory Information System', 'Diagnostics', 'dept-lab',
      'Halts automated barcode order routing; requires paper requisitions and runner dispatch.',
      'Network Services and Electronic Health Record (EHR).',
      690, 350, now,
    ],
    [
      'sys-rad', 'RIS', 'Radiology Information System', 'Imaging Workflow', 'dept-rad',
      'Slows imaging worklist retrieval and digital report distribution to ordering units.',
      'Network Services and Electronic Health Record (EHR).',
      420, 410, now,
    ],
    [
      'sys-pharm', 'PIS', 'Pharmacy Information System', 'Medication Safety', 'dept-pharm',
      'Suspends electronic prescription queues; triggers manual formulary and safety verification.',
      'Network Services, Hospital Information System, and Electronic Health Record (EHR).',
      160, 360, now,
    ],
  ];

  for (const s of systems) {
    insertSys.run(...s);
  }

  // 4. System Dependencies (Edges)
  const insertDep = db.prepare(`
    INSERT OR IGNORE INTO system_dependencies (id, source_system_id, target_system_id, department_id, dependency_type, criticality)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const dependencies = [
    ['dep-1', 'sys-net', 'sys-his', 'dept-ed', 'Core Infrastructure', 'Critical'],
    ['dep-2', 'sys-net', 'sys-ehr', 'dept-icu', 'Core Infrastructure', 'Critical'],
    ['dep-3', 'sys-net', 'sys-pharm', 'dept-pharm', 'Core Infrastructure', 'High'],
    ['dep-4', 'sys-net', 'sys-rad', 'dept-rad', 'Core Infrastructure', 'High'],
    ['dep-5', 'sys-his', 'sys-ehr', 'dept-ed', 'Identity & Admission Sync', 'Critical'],
    ['dep-6', 'sys-his', 'sys-ot', 'dept-ot', 'Surgical Slot Sync', 'High'],
    ['dep-7', 'sys-ehr', 'sys-icu', 'dept-icu', 'Clinical Telemetry Link', 'Critical'],
    ['dep-8', 'sys-ehr', 'sys-ot', 'dept-ot', 'Pre-Op Checklist Link', 'High'],
    ['dep-9', 'sys-ehr', 'sys-lab', 'dept-lab', 'Order & Result Routing', 'High'],
    ['dep-10', 'sys-ehr', 'sys-rad', 'dept-rad', 'Imaging Order Queue', 'Medium'],
    ['dep-11', 'sys-ehr', 'sys-pharm', 'dept-pharm', 'Medication Order Sync', 'Critical'],
    ['dep-12', 'sys-his', 'sys-pharm', 'dept-pharm', 'Billing & Inventory Sync', 'Medium'],
  ];

  for (const dep of dependencies) {
    insertDep.run(...dep);
  }

  // 5. Eight Incident Scenarios
  const insertScenario = db.prepare(`
    INSERT OR IGNORE INTO incident_scenarios (
      id, code, name, description, affected_systems_json,
      affected_departments_json, simulated_severity, possible_consequences_json, recommended_steps_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const scenarios = [
    [
      'scn-ransomware', 'SCN-01', 'Ransomware Simulation',
      'Simulated widespread file-encryption disruption locking core clinical repositories and internal network shares.',
      JSON.stringify(['sys-net', 'sys-his', 'sys-ehr', 'sys-lab', 'sys-rad', 'sys-pharm', 'sys-ot', 'sys-icu']),
      JSON.stringify(['dept-ed', 'dept-icu', 'dept-ot', 'dept-lab', 'dept-rad', 'dept-pharm']),
      'Critical',
      JSON.stringify([
        'Hospital-wide unavailability of digital patient records and order queues',
        'Immediate shift to approved paper downtime forms across all six units',
        'Delayed inter-departmental lab and imaging turnarounds requiring manual runners',
      ]),
      JSON.stringify([
        'Isolate affected network segments in simulation command view',
        'Activate hospital-wide paper downtime documentation packets',
        'Prioritize Emergency and ICU continuity communication channels',
        'Verify clean immutable backup checkpoints before staged restoration',
      ]),
    ],
    [
      'scn-network', 'SCN-02', 'Hospital Network Outage',
      'Simulated core switching and campus VLAN outage interrupting inter-system digital communication.',
      JSON.stringify(['sys-net', 'sys-his', 'sys-ehr', 'sys-icu', 'sys-lab', 'sys-rad', 'sys-pharm']),
      JSON.stringify(['dept-ed', 'dept-icu', 'dept-lab', 'dept-rad', 'dept-pharm']),
      'Critical',
      JSON.stringify([
        'Centralized monitoring aggregation interrupted across campus',
        'Workstations unable to reach EHR or diagnostic worklists',
        'Increased manual handoff load on ward coordinators',
      ]),
      JSON.stringify([
        'Switch critical care units to local bedside observation protocols',
        'Deploy authorized radio/intercom clinical coordination channels',
        'Restore core Network Services prior to dependent clinical servers',
      ]),
    ],
    [
      'scn-ehr', 'SCN-03', 'Electronic Health Record Unavailability',
      'Simulated EHR application tier outage blocking electronic charting, order entry, and allergy lookups.',
      JSON.stringify(['sys-ehr', 'sys-icu', 'sys-ot', 'sys-lab', 'sys-rad', 'sys-pharm']),
      JSON.stringify(['dept-ed', 'dept-icu', 'dept-ot', 'dept-lab', 'dept-pharm']),
      'High',
      JSON.stringify([
        'Clinicians unable to view longitudinal digital histories or enter e-orders',
        'Increased dependency on manual pharmacy and lab verification checklists',
        'Pre-operative surgical verification requires paper chart reconciliation',
      ]),
      JSON.stringify([
        'Distribute downtime paper charting binders and stamped patient labels',
        'Route urgent lab and pharmacy orders via dual-verified paper slips',
        'Queue retrospective chart entry plan for post-recovery reconciliation',
      ]),
    ],
    [
      'scn-lab', 'SCN-04', 'Laboratory System Disruption',
      'Simulated Laboratory Information System (LIS) disruption affecting automated sample tracking and result dispatch.',
      JSON.stringify(['sys-lab']),
      JSON.stringify(['dept-lab', 'dept-ed', 'dept-icu']),
      'High',
      JSON.stringify([
        'Automated barcode routing paused; manual accession logbooks required',
        'STAT emergency and ICU assay results require direct telephone/runner confirmation',
      ]),
      JSON.stringify([
        'Initiate manual specimen accession numbering in Laboratory',
        'Establish dedicated runner loop between Emergency, ICU, and Lab',
        'Require dual-signature readback for urgent verbal result relays',
      ]),
    ],
    [
      'scn-rad', 'SCN-05', 'Radiology System Disruption',
      'Simulated Radiology Information System (RIS) outage interrupting imaging worklists and report distribution.',
      JSON.stringify(['sys-rad']),
      JSON.stringify(['dept-rad', 'dept-ed', 'dept-ot']),
      'Moderate',
      JSON.stringify([
        'Scheduled imaging worklists delayed without digital order sync',
        'Manual transfer or local console review needed for urgent trauma scans',
      ]),
      JSON.stringify([
        'Activate manual radiology requisition log at front intake',
        'Prioritize Emergency trauma and pre-op imaging queues',
        'Use approved local viewing protocols with written interim notes',
      ]),
    ],
    [
      'scn-pharm', 'SCN-06', 'Pharmacy System Disruption',
      'Simulated Pharmacy Information System disruption suspending electronic medication order queues and automated dispensing sync.',
      JSON.stringify(['sys-pharm']),
      JSON.stringify(['dept-pharm', 'dept-icu', 'dept-ed', 'dept-ot']),
      'High',
      JSON.stringify([
        'Electronic prescription verification halted; requires manual pharmacist review',
        'Increased risk of inventory synchronization lag across ward cabinets',
      ]),
      JSON.stringify([
        'Switch to standardized paper medication order forms with allergy check',
        'Require two-person pharmacist verification for high-alert ward stock',
        'Audit emergency crash-cart and ICU stock replenishment manually',
      ]),
    ],
    [
      'scn-device', 'SCN-07', 'Medical Device Connectivity Interruption',
      'Simulated telemetry gateway disruption interrupting centralized ICU monitoring dashboards without affecting local bedside hardware.',
      JSON.stringify(['sys-icu', 'sys-net']),
      JSON.stringify(['dept-icu', 'dept-ed']),
      'High',
      JSON.stringify([
        'Central nursing station telemetry feeds unavailable',
        'Requires direct in-room visual observation intervals and manual flowsheet logging',
      ]),
      JSON.stringify([
        'Assign dedicated bedside monitoring rounds for all ICU bays',
        'Verify local alarm audio thresholds remain active on standalone units',
        'Inspect telemetry gateway segmentation prior to reconnecting',
      ]),
    ],
    [
      'scn-data', 'SCN-08', 'Data Access Disruption',
      'Simulated identity and directory access outage preventing role-based clinical portal logins across shared workstations.',
      JSON.stringify(['sys-his', 'sys-ehr']),
      JSON.stringify(['dept-ed', 'dept-ot', 'dept-pharm', 'dept-rad']),
      'Moderate',
      JSON.stringify([
        'Staff unable to authenticate into HIS/EHR terminals via standard directory',
        'Admission registration and discharge summaries delayed',
      ]),
      JSON.stringify([
        'Use pre-authorized break-glass local continuity rosters',
        'Record admissions and discharges in sequential downtime ledgers',
        'Audit all emergency access tokens once identity directory stabilizes',
      ]),
    ],
  ];

  for (const sc of scenarios) {
    insertScenario.run(...sc);
  }

  // 6. Sample Simulation Session (Baseline Completed History Record) - only if table is empty
  const sessionCount = (db.prepare('SELECT COUNT(*) as cnt FROM simulation_sessions').get() as { cnt: number }).cnt;
  if (sessionCount === 0) {
    const pastStart = new Date(Date.now() - 86400000).toISOString();
    const pastEnd = new Date(Date.now() - 82800000).toISOString();
    db.prepare(`
      INSERT INTO simulation_sessions (
        id, scenario_id, scenario_name, status, initiated_by_user_id, initiated_by_name,
        started_at, ended_at, notes
      ) VALUES (?, ?, ?, 'Completed', 'usr-adm-001', 'Hospital Admin', ?, ?, ?)
    `).run(
      'sim-baseline-001',
      'scn-lab',
      'Laboratory System Disruption',
      pastStart,
      pastEnd,
      'Completed baseline tabletop continuity drill verifying manual specimen runner workflow.'
    );

    // Sample Recovery Tasks (for baseline drill)
    const insertTask = db.prepare(`
      INSERT INTO recovery_tasks (
        id, session_id, task_title, department_id, department_name, priority_score, priority_category,
        related_systems_json, dependencies_text, suggested_sequence, priority_rationale, status,
        updated_by, updated_at, created_at
      ) VALUES (?, 'sim-baseline-001', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Hospital Admin', ?, ?)
    `);

    insertTask.run(
      'tsk-base-1',
      'Verify Laboratory Information System (LIS) database integrity',
      'dept-lab', 'Laboratory', 84, 'High',
      JSON.stringify(['Laboratory Information System', 'Network Services']),
      'Requires Network Services connectivity check before LIS queue restart',
      1,
      'High priority: Laboratory feeds urgent diagnostics to Emergency and ICU.',
      'Completed', pastEnd, pastStart
    );
    insertTask.run(
      'tsk-base-2',
      'Reconcile paper accession logs with EHR order backlog',
      'dept-ed', 'Emergency Department', 78, 'High',
      JSON.stringify(['Electronic Health Record (EHR)', 'Laboratory Information System']),
      'Depends on LIS service restoration',
      2,
      'High priority: Ensures Emergency acute intake records match completed assays.',
      'Completed', pastEnd, pastStart
    );

    // Sample Safety Alerts
    const insertAlert = db.prepare(`
      INSERT INTO safety_alerts (
        id, alert_code, session_id, alert_type, title, description,
        department_id, department_name, severity, status, acknowledged_by, acknowledged_at, created_at
      ) VALUES (?, ?, 'sim-baseline-001', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertAlert.run(
      'alt-base-1', 'ALT-1001', 'Simulation Completion Alert',
      'Baseline Continuity Drill Completed (Synthetic)',
      'Scheduled tabletop simulation for Laboratory System Disruption concluded with all continuity checklists verified.',
      'dept-lab', 'Laboratory', 'Moderate', 'Resolved', 'Hospital Admin', pastEnd, pastEnd
    );
    insertAlert.run(
      'alt-base-2', 'ALT-1002', 'System Dependency Warning',
      'Quarterly Downtime Binder Readiness Check',
      'Verify physical downtime documentation kits remain stocked across Emergency, ICU, and Pharmacy stations.',
      'dept-ed', 'Emergency Department', 'Low', 'Acknowledged', 'Dr. Arun Kumar', pastEnd, pastStart
    );

    // Sample Safe Alternatives
    db.prepare(`
      INSERT INTO safe_alternatives (
        id, session_id, department_id, department_name, category, proposed_alternative,
        reason, required_staff_approval, priority, status, reviewed_by, reviewed_at, created_at
      ) VALUES (?, 'sim-baseline-001', 'dept-lab', 'Laboratory', 'Manual Coordination Workflow',
        'Manual sequential specimen accession numbering with dedicated STAT runner dispatch',
        'Maintains urgent sample turnaround while Laboratory Information System undergoes simulated verification.',
        'Laboratory Director & Duty Pathologist', 'High', 'Completed', 'Hospital Admin', ?, ?)
    `).run('saf-base-1', pastEnd, pastStart);

    // Sample Audit Event
    db.prepare(`
      INSERT INTO audit_logs (
        id, event_type, actor_user_id, actor_login_id, actor_name, actor_role,
        target_entity, target_id, summary, details_json, created_at
      ) VALUES (?, 'SIMULATION_BASELINE_SEEDED', 'usr-adm-001', 'ADM001', 'Hospital Admin', 'Hospital Admin',
        'SimulationSessions', 'sim-baseline-001',
        'Baseline synthetic continuity drill initialized in audit ledger.',
        ?, ?)
    `).run('aud-base-1', JSON.stringify({ scenario: 'Laboratory System Disruption', synthetic: true }), pastEnd);
  }

  // 7. Patient Demo Profiles (Idempotent - includes Karthik PAT001 plus 2 isolated synthetic profiles)
  const insertProfile = db.prepare(`
    INSERT OR IGNORE INTO patient_demo_profiles (
      id, user_id, patient_code, full_name, age_group, department_id, department_name,
      assigned_doctor_id, assigned_doctor_name, synthetic_case_title, case_status,
      continuity_plan_note, safety_guidance, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProfile.run(
    'pat-prof-001', 'usr-pat-001', 'PAT001', 'Karthik', 'Adult (Synthetic Demo)',
    'dept-ed', 'Emergency Department', 'usr-doc-001', 'Dr. Arun Kumar',
    'Synthetic Observation Case — Continuity Awareness Demo',
    'Stable — Active Continuity Monitoring (Synthetic)',
    'Paper-backup registration slip and verified medication list on file for simulation continuity.',
    'Educational demo profile only. In simulated downtime events, clinical teams confirm updates directly via authorized staff.',
    now
  );
  insertProfile.run(
    'pat-prof-002', 'usr-pat-sim-002', 'PAT-SIM-002', 'Ananya Rao (Synthetic)', 'Adult (Synthetic Demo)',
    'dept-icu', 'Intensive Care Unit (ICU)', 'usr-doc-001', 'Dr. Arun Kumar',
    'Synthetic ICU Telemetry Continuity Case',
    'Bedside Continuity Protocol Active (Synthetic)',
    'Local bedside monitor thresholds verified; manual flowsheet binder staged at ICU Station B.',
    'Authorized clinical review required for any simulated telemetry escalation.',
    now
  );
  insertProfile.run(
    'pat-prof-003', 'usr-pat-sim-003', 'PAT-SIM-003', 'Suresh Babu (Synthetic)', 'Senior (Synthetic Demo)',
    'dept-pharm', 'Pharmacy', 'usr-doc-001', 'Dr. Arun Kumar',
    'Synthetic Medication Reconciliation Continuity Case',
    'Scheduled Pharmacy Review (Synthetic)',
    'Printed formulary verification sheet prepared to prevent dispensing delays during LIS/PIS drills.',
    'Double-check manual allergy tags during simulated Pharmacy downtime.',
    now
  );

  // 8. Initial Notifications (if empty)
  const notifCount = (db.prepare('SELECT COUNT(*) as cnt FROM notifications').get() as { cnt: number }).cnt;
  if (notifCount === 0) {
    const insertNotif = db.prepare(`
      INSERT INTO notifications (id, recipient_user_id, recipient_role, title, message, severity, related_department, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
    `);
    insertNotif.run(
      'not-init-pat', 'usr-pat-001', 'Patient',
      'Synthetic Continuity Profile Active',
      'Your synthetic demo profile (PAT001) is ready. All hospital status updates shown here are educational simulations.',
      'Info', 'Emergency Department', now
    );
    insertNotif.run(
      'not-init-doc', 'usr-doc-001', 'Doctor',
      'Department Continuity Readiness Confirmed',
      'All six hospital departments are currently in baseline readiness. Three synthetic demo cases are assigned for review.',
      'Info', 'Emergency Department', now
    );
    insertNotif.run(
      'not-init-adm', 'usr-adm-001', 'Hospital Admin',
      'Command Center Initialized',
      'All 6 departments, 8 connected systems, and 8 cyber incident scenarios are ready for simulation exercises.',
      'Info', 'Emergency Department', now
    );
  }
}

initSchema();
seedDatabase();
