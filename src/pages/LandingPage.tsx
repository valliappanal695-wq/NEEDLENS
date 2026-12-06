import { useState } from 'react';
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  ClipboardList,
  FileSpreadsheet,
  Network,
  Shield,
  Sliders,
} from 'lucide-react';
import { useAuth, defaultRouteForRole } from '../context/AuthContext.tsx';
import { EDUCATIONAL_DISCLAIMER } from '../components/AppShell.tsx';
import type { AppRoute } from '../types.ts';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
}

const FEATURES = [
  {
    index: '01',
    title: 'Hospital Command Center Across Six Departments',
    description:
      'Monitors Emergency Department, ICU, Operation Theatre, Radiology, Laboratory, and Pharmacy with clear Normal, Warning, At Risk, and Critical operational states.',
    icon: Activity,
    span: 'lg:col-span-2',
  },
  {
    index: '02',
    title: 'Dependency Map for Connected Medical Systems',
    description:
      'Visualizes how Network Services, EHR, HIS, LIS, RIS, Pharmacy, ICU Telemetry, and OT Scheduling rely on one another.',
    icon: Network,
    span: 'lg:col-span-1',
  },
  {
    index: '03',
    title: 'Incident Simulation with Recovery Priorities',
    description:
      'Runs eight predefined synthetic disruption scenarios with rule-based scoring to sequence infrastructure and departmental restoration.',
    icon: Sliders,
    span: 'lg:col-span-1',
  },
  {
    index: '04',
    title: 'Patient Safety Alert Center',
    description:
      'Captures simulated disruption alerts, dependency warnings, and recovery pending notices with acknowledgement tracking.',
    icon: AlertOctagon,
    span: 'lg:col-span-2',
  },
  {
    index: '05',
    title: 'Safe Alternative Planning',
    description:
      'Structures approved downtime documentation, manual coordination workflows, and staff-reviewed escalation paths.',
    icon: ClipboardList,
    span: 'lg:col-span-1',
  },
  {
    index: '06',
    title: 'Incident Audit and Reporting',
    description:
      'Logs every sign-in, simulation control, task update, and alert acknowledgement with CSV and printable report exports.',
    icon: FileSpreadsheet,
    span: 'lg:col-span-2',
  },
];

const SIX_DEPARTMENTS = [
  { code: 'ED', name: 'Emergency Department', focus: 'Acute triage, rapid intake, and downtime registration packets' },
  { code: 'ICU', name: 'Intensive Care Unit (ICU)', focus: 'Bedside observation continuity when central telemetry drops' },
  { code: 'OT', name: 'Operation Theatre', focus: 'Manual surgical suite scheduling and pre-op checklist continuity' },
  { code: 'RAD', name: 'Radiology', focus: 'Manual imaging intake registers and trauma scan prioritization' },
  { code: 'LAB', name: 'Laboratory', focus: 'Sequential specimen accession logs and STAT runner dispatch' },
  { code: 'PHARM', name: 'Pharmacy', focus: 'Paper medication orders and dual-pharmacist allergy checks' },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const { user } = useAuth();
  const [imgFailed, setImgFailed] = useState(false);

  const primaryActionRoute: AppRoute = user ? defaultRouteForRole(user.role) : '/login';
  const primaryActionLabel = user ? 'Open Dashboard' : 'Sign In';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="font-display text-lg font-extrabold tracking-tight text-[#0A1628] whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <Shield className="w-5 h-5 text-cyan-600 shrink-0" />
            <span>NEEDLENS</span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600" aria-label="Landing sections">
            <a href="#features" className="hover:text-[#0A1628] transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#departments" className="hover:text-[#0A1628] transition-colors whitespace-nowrap shrink-0">
              Departments
            </a>
            <a href="#previews" className="hover:text-[#0A1628] transition-colors whitespace-nowrap shrink-0">
              Architecture
            </a>
            <a href="#continuity" className="hover:text-[#0A1628] transition-colors whitespace-nowrap shrink-0">
              Continuity
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(primaryActionRoute)}
              className="px-4 py-2 rounded-lg bg-[#0A1628] text-white text-sm font-semibold hover:bg-[#112240] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {primaryActionLabel}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split Section */}
        <section className="bg-[#0A1628] text-white border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="text-xs font-semibold tracking-wider text-cyan-300 mb-3">
                NEEDLENS – CARECONTINUITY · HACKZ 2026
              </div>
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.12] mb-5"
                style={{ fontSize: 'clamp(2.1rem, 3.8vw, 3.35rem)', textWrap: 'balance' }}
              >
                When Cyber Disruption Happens, Patient Care Must Continue.
              </h1>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
                A hospital continuity simulation for planning safe operations and recovery during cyber disruptions. Every department, device and incident in this environment is synthetic.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate(primaryActionRoute)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <span>{user ? 'Go to My Dashboard' : 'Launch Simulation Sign-In'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#previews"
                  className="inline-flex items-center px-5 py-3 rounded-lg border border-slate-700 text-slate-200 text-sm font-medium hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  Explore Architecture
                </a>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-700/80 bg-[#112240] min-h-[260px] lg:min-h-[380px] flex items-center justify-center relative">
                {!imgFailed ? (
                  <img
                    src="/src/assets/images/hero_continuity_center_1796548035420.jpg"
                    alt="NEEDLENS CareContinuity hospital operations command room simulation"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-8 text-center space-y-3">
                    <Shield className="w-12 h-12 text-cyan-400 mx-auto" />
                    <div className="font-display font-semibold text-white">
                      Hospital Continuity Command Simulation
                    </div>
                    <p className="text-sm text-slate-300 max-w-sm mx-auto">
                      Synthetic six-department preparedness and dependency mapping environment.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Grounded Scope Strip */}
          <div className="border-t border-slate-800/90 bg-[#060f1e]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <div className="font-mono text-2xl font-semibold text-cyan-400 tabular-nums">6</div>
                <div className="text-xs text-slate-300 mt-0.5">Hospital Departments Simulated</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold text-cyan-400 tabular-nums">8</div>
                <div className="text-xs text-slate-300 mt-0.5">Connected Digital Systems Mapped</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold text-cyan-400 tabular-nums">8</div>
                <div className="text-xs text-slate-300 mt-0.5">Cyber Disruption Scenarios</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold text-teal-400 tabular-nums">3 Roles</div>
                <div className="text-xs text-slate-300 mt-0.5">Doctor, Patient & Hospital Admin</div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Capabilities Bento Grid */}
        <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A1628] tracking-tight">
              Six Integrated Continuity Modules
            </h2>
            <p className="text-slate-600 mt-2 leading-relaxed">
              Every module shares a structured backend model to evaluate dependencies, sequence recovery tasks, and keep authorized staff coordinated during simulated downtime.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.index}
                  className={`${feat.span} rounded-xl bg-white border border-slate-200 p-6 flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="font-mono text-xs font-semibold text-teal-700">{feat.index}</span>
                      <Icon className="w-5 h-5 text-cyan-600" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 mb-2">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{feat.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Six-Department Overview */}
        <section id="departments" className="bg-white border-y border-slate-200 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A1628] tracking-tight">
                Six-Department Hospital Overview
              </h2>
              <p className="text-slate-600 mt-2 leading-relaxed">
                Each simulated department tracks operational readiness, upstream system dependencies, and approved manual continuity procedures.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {SIX_DEPARTMENTS.map((dept) => (
                <div key={dept.code} className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                  <div className="font-mono text-xs font-semibold text-cyan-700 mb-1.5">{dept.code}</div>
                  <h3 className="font-display text-base font-semibold text-slate-900">{dept.name}</h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{dept.focus}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Dependency Mapping & Incident Simulation Previews */}
        <section id="previews" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid lg:grid-cols-2 gap-8 items-stretch">
            {/* Dependency Map Preview */}
            <div className="rounded-xl bg-white border border-slate-200 p-6 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0A1628]">
                  Dependency Mapping Preview
                </h2>
                <p className="text-sm text-slate-600 mt-1.5 mb-5">
                  Trace how a core disruption in Network Services or EHR cascades across clinical departments.
                </p>

                <div className="rounded-lg bg-[#0A1628] p-4 border border-slate-800">
                  <svg viewBox="0 0 520 220" className="w-full h-auto" role="img" aria-label="System dependency preview graph">
                    <line x1="95" y1="110" x2="225" y2="55" stroke="#06b6d4" strokeWidth="2" strokeDasharray="4 3" />
                    <line x1="95" y1="110" x2="225" y2="165" stroke="#06b6d4" strokeWidth="2" />
                    <line x1="265" y1="55" x2="415" y2="45" stroke="#14b8a6" strokeWidth="2" />
                    <line x1="265" y1="165" x2="415" y2="110" stroke="#f97316" strokeWidth="2" />
                    <line x1="265" y1="165" x2="415" y2="175" stroke="#f97316" strokeWidth="2" />

                    <g>
                      <rect x="20" y="88" width="110" height="44" rx="8" fill="#112240" stroke="#ef4444" strokeWidth="2" />
                      <text x="75" y="108" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="600">Network Services</text>
                      <text x="75" y="122" textAnchor="middle" fill="#fca5a5" fontSize="9">Core Tier</text>
                    </g>

                    <g>
                      <rect x="195" y="33" width="110" height="44" rx="8" fill="#112240" stroke="#f97316" strokeWidth="2" />
                      <text x="250" y="53" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="600">HIS</text>
                      <text x="250" y="67" textAnchor="middle" fill="#fdba74" fontSize="9">Warning</text>
                    </g>

                    <g>
                      <rect x="195" y="143" width="110" height="44" rx="8" fill="#112240" stroke="#ef4444" strokeWidth="2" />
                      <text x="250" y="163" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="600">EHR Core</text>
                      <text x="250" y="177" textAnchor="middle" fill="#fca5a5" fontSize="9">Simulated Outage</text>
                    </g>

                    <g>
                      <rect x="370" y="23" width="130" height="40" rx="8" fill="#112240" stroke="#22c55e" strokeWidth="2" />
                      <text x="435" y="47" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="600">OT Scheduling</text>
                    </g>

                    <g>
                      <rect x="370" y="90" width="130" height="40" rx="8" fill="#112240" stroke="#f97316" strokeWidth="2" />
                      <text x="435" y="114" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="600">ICU Monitoring</text>
                    </g>

                    <g>
                      <rect x="370" y="155" width="130" height="40" rx="8" fill="#112240" stroke="#f97316" strokeWidth="2" />
                      <text x="435" y="179" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="600">Pharmacy &amp; Lab</text>
                    </g>
                  </svg>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
                <span>Green: Normal · Orange: Warning · Red: Simulated Disruption</span>
              </div>
            </div>

            {/* Incident Simulation Preview */}
            <div className="rounded-xl bg-white border border-slate-200 p-6 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0A1628]">
                  Incident Simulation Preview
                </h2>
                <p className="text-sm text-slate-600 mt-1.5 mb-5">
                  Trigger controlled tabletop scenarios to evaluate operational impact and generate prioritized recovery tasks.
                </p>

                <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                  {[
                    { code: 'SCN-01', name: 'Ransomware Simulation', sev: 'Critical', scope: 'All 6 Departments' },
                    { code: 'SCN-02', name: 'Hospital Network Outage', sev: 'Critical', scope: '5 Departments' },
                    { code: 'SCN-03', name: 'Electronic Health Record Unavailability', sev: 'High', scope: '5 Departments' },
                    { code: 'SCN-06', name: 'Pharmacy System Disruption', sev: 'High', scope: '4 Departments' },
                  ].map((item) => (
                    <div key={item.code} className="px-4 py-3 bg-white flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">{item.name}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {item.code} · {item.scope}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          item.sev === 'Critical' ? 'text-red-700' : 'text-orange-700'
                        }`}
                      >
                        {item.sev}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => onNavigate(primaryActionRoute)}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0A1628] text-white text-sm font-semibold hover:bg-[#112240] transition-colors min-h-[44px]"
                >
                  {user ? 'Open Continuity Workspace' : 'Sign In to Run Simulations'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Patient-Care Continuity Explanation & Team Credit */}
        <section id="continuity" className="bg-white border-t border-slate-200 py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10">
            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0A1628] tracking-tight">
                Why Patient-Care Continuity Matters
              </h2>
              <p className="text-slate-600 leading-relaxed">
                Cyber resilience is not only about protecting systems. It is also about keeping essential care operations prepared for disruption. When digital tools slow down or become unavailable, clinical teams rely on pre-planned manual workflows, clear escalation routes, and structured system recovery order.
              </p>
              <p className="text-slate-600 leading-relaxed">
                NEEDLENS – CARECONTINUITY trains hospital administrators and staff to inspect dependencies before incidents occur, run safe synthetic drills, and require authorized human review before adopting any downtime alternative.
              </p>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-slate-50 border border-slate-200 p-6 space-y-3">
              <div className="text-xs font-semibold text-teal-700">Competition &amp; Research Attribution</div>
              <div className="font-display text-lg font-bold text-[#0A1628]">
                HACKZ 2026 · Information Security
              </div>
              <div className="text-sm text-slate-700 space-y-1.5">
                <div>
                  <span className="font-semibold">Team Name:</span> PRIVACY PULSE
                </div>
                <div>
                  <span className="font-semibold">Institution:</span> Dr. N.G.P. Institute of Technology
                </div>
                <div>
                  <span className="font-semibold">Team Leader:</span> Valliappan
                </div>
                <div>
                  <span className="font-semibold">Team Members:</span> Vasantha Ruban, Akash
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Landing Footer */}
      <footer className="bg-[#0A1628] text-slate-300 border-t border-slate-800 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between gap-4 text-xs">
          <p className="max-w-3xl leading-relaxed text-slate-300">{EDUCATIONAL_DISCLAIMER}</p>
          <div className="text-slate-400 whitespace-nowrap shrink-0">
            NEEDLENS – CARECONTINUITY · Team PRIVACY PULSE
          </div>
        </div>
      </footer>
    </div>
  );
}
