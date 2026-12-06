export type UserRole = 'Doctor' | 'Patient' | 'Hospital Admin';

export interface User {
  id: string;
  login_id: string;
  name: string;
  role: UserRole;
  access_description: string;
  status: 'Active' | 'Disabled';
  created_at?: string;
  last_login_at: string | null;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  criticality_weight: number;
  operational_status: 'Normal' | 'Warning' | 'At Risk' | 'Critical';
  simulated_incident_status: string;
  dependency_status: 'Nominal' | 'Degraded' | 'Disrupted';
  priority_level: 'Critical' | 'High' | 'Medium' | 'Low';
  description: string;
  last_updated_at: string;
}

export interface ConnectedSystem {
  id: string;
  code: string;
  name: string;
  category: string;
  connected_department_id: string;
  department_name: string;
  department_status: string;
  operational_status: 'Normal' | 'Warning' | 'Disrupted';
  potential_operational_impact: string;
  recovery_dependencies: string;
  node_x: number;
  node_y: number;
  updated_at: string;
}

export interface SystemDependency {
  id: string;
  source_system_id: string;
  target_system_id: string;
  department_id: string;
  dependency_type: string;
  criticality: 'Critical' | 'High' | 'Medium' | 'Low';
}

export interface IncidentScenario {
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

export interface SimulationSession {
  id: string;
  scenario_id: string;
  scenario_name: string;
  status: 'Running' | 'Paused' | 'Completed' | 'Reset';
  initiated_by_user_id: string;
  initiated_by_name: string;
  started_at: string;
  paused_at: string | null;
  resumed_at: string | null;
  ended_at: string | null;
  notes: string;
}

export interface DepartmentImpactRecord {
  id: string;
  session_id: string;
  department_id: string;
  department_name: string;
  affected_systems_json: string;
  potential_operational_impact: string;
  impact_level: 'Low' | 'Moderate' | 'High' | 'Critical';
  department_priority: string;
  assessment_explanation: string;
  is_simulated_label: string;
  created_at: string;
}

export interface RecoveryTask {
  id: string;
  session_id: string | null;
  task_title: string;
  department_id: string;
  department_name: string;
  priority_score: number;
  priority_category: 'Critical' | 'High' | 'Medium' | 'Low';
  related_systems_json: string;
  dependencies_text: string;
  suggested_sequence: number;
  priority_rationale: string;
  status: 'Pending' | 'In Progress' | 'Completed';
  updated_by: string | null;
  updated_at: string;
  created_at: string;
}

export interface SafetyAlert {
  id: string;
  alert_code: string;
  session_id: string | null;
  alert_type: string;
  title: string;
  description: string;
  department_id: string;
  department_name: string;
  severity: 'Low' | 'Moderate' | 'High' | 'Critical';
  status: 'New' | 'Acknowledged' | 'Resolved';
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  event_type: string;
  actor_user_id: string | null;
  actor_login_id: string;
  actor_name: string;
  actor_role: string;
  target_entity: string;
  target_id: string | null;
  summary: string;
  details_json: string;
  created_at: string;
}

export interface PatientDemoProfile {
  id: string;
  user_id: string;
  patient_code: string;
  full_name: string;
  age_group: string;
  department_id: string;
  department_name: string;
  assigned_doctor_id: string;
  assigned_doctor_name: string;
  synthetic_case_title: string;
  case_status: string;
  continuity_plan_note: string;
  safety_guidance: string;
  updated_at: string;
}

export interface NotificationItem {
  id: string;
  recipient_user_id: string | null;
  recipient_role: string;
  title: string;
  message: string;
  severity: 'Info' | 'Moderate' | 'High' | 'Critical';
  related_department: string;
  is_read: number;
  created_at: string;
}

export interface SafeAlternative {
  id: string;
  session_id: string | null;
  department_id: string;
  department_name: string;
  category: string;
  proposed_alternative: string;
  reason: string;
  required_staff_approval: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  status: 'Proposed' | 'Under Review' | 'Approved' | 'Rejected' | 'Completed';
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export type AppRoute =
  | '/'
  | '/login'
  | '/doctor'
  | '/patient'
  | '/admin'
  | '/command-center'
  | '/dependency-map'
  | '/simulator'
  | '/impact-analyzer'
  | '/safe-alternatives'
  | '/recovery-priority'
  | '/alerts'
  | '/audit-reports'
  | '/account-management';
