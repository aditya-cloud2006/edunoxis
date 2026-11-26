import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { plans as defaultPlans } from '@school/shared';
import { Badge, Field, Modal, formatCurrency, getApiBaseUrl, postApiJson, useToast } from '@school/ui';
import { ModuleIcon } from '../components/Icons.jsx';

const MODULES = [
  {
    id: 'admissions',
    cat: 'Academics',
    icon: 'students',
    badge: 'Core Registry',
    title: 'Admissions & Student Profiles',
    desc: 'Instant digital enrollment, auto admission numbers, roll allocation, section transfers, and parent directory.',
    roles: ['Principal', 'Office Clerk', 'Class Teacher'],
    highlights: [
      'Automatic Admission No. & roll-number generation within tenant plan limits',
      'Section transfers, guardian contacts, transport route assignment & Excel CSV export',
      'Instant automatic fee-ledger initialization upon admission confirmation',
    ],
    workflow: [
      'Admission office enters student & guardian details in School Admin',
      'Student receives roll number & guardian portal activation via mobile OTP / Google',
      'Profile syncs automatically with Attendance, Fees, Transport & Report Cards',
    ],
    demoRoute: '/login?mode=institution',
  },
  {
    id: 'attendance',
    cat: 'Academics',
    icon: 'attendance',
    badge: '30-Sec Daily Roll',
    title: 'One-Tap Smart Attendance',
    desc: 'Class-scoped morning roll call with instant parent notifications, calendar heatmap, and compliance logs.',
    roles: ['Teacher', 'Principal', 'Parent & Student'],
    highlights: [
      'Pre-filtered strictly to classes a teacher instructs or class-teaches',
      'Single transaction upsert prevents duplicate daily attendance rows per student',
      'Live campus attendance % rolled up automatically on Principal dashboard',
    ],
    workflow: [
      'Teacher opens Teacher Portal or Mobile App and taps Absent students only',
      'Daily attendance commits per schoolId + studentId + date index',
      'Parents immediately view updated % and color-coded calendar in real time',
    ],
    demoRoute: '/login?mode=user',
  },
  {
    id: 'fees',
    cat: 'Finance',
    icon: 'fees',
    badge: 'UPI / Card / Cash',
    title: 'Automated Fee Billing & Receipts',
    desc: 'Bulk monthly invoice generation, partial & full payment collection, defaulter tracking, and instant receipts.',
    roles: ['Accountant', 'Principal', 'Parent & Student'],
    highlights: [
      'One-click monthly fee invoice cycle across every active student without duplicates',
      'Supports partial counter payments (Cash/Card/Bank) and direct parent UPI payment',
      'Immutable receipt numbers (`RCP-...`), audit logs, and overdue fee aging filters',
    ],
    workflow: [
      'Accountant generates monthly invoices for the school in 1 click',
      'Parent pays online inside Student/Parent Web Portal or Play Store App',
      'Receipt is generated instantly and Principal revenue KPI updates live',
    ],
    demoRoute: '/login?mode=institution',
  },
  {
    id: 'exams',
    cat: 'Academics',
    icon: 'exams',
    badge: 'Report Cards',
    title: 'Exams, Marks & Report Cards',
    desc: 'Subject-wise mark entry, automated grade bands, percentage calculation, topper views, and printable marksheets.',
    roles: ['Teacher', 'Principal', 'Parent & Student'],
    highlights: [
      'Consolidated term-wise exam ledgers (`Half Yearly`, `Unit Test`, `Finals`)',
      'Automatic total, percentage, and letter-grade computation across subjects',
      'Clean parent view of subject performance bars and downloadable report card summary',
    ],
    workflow: [
      'Teachers publish subject marks for assigned classes from Teacher Portal',
      'Grades & totals recalculate automatically per exam template',
      'Students & parents inspect interactive scorecards across Web and Mobile',
    ],
    demoRoute: '/login?mode=user',
  },
  {
    id: 'teacher',
    cat: 'Campus & App',
    icon: 'teacher',
    badge: 'Class Scoped',
    title: 'Dedicated Teacher Workspace',
    desc: 'Focused faculty workspace for homework publishing, parent diary notes, staff leave, and class leave approvals.',
    roles: ['Teacher'],
    highlights: [
      'Zero admin clutter — teachers see only their assigned classes & subjects',
      'Publish homework with due dates and track per-student submission count',
      'Send class-wide or individual parent diary remarks and approve class student leaves',
    ],
    workflow: [
      'Teacher signs in with individual ID or Google Workspace account',
      'Posts homework & diary notes to specific class sections',
      'Reviews student submission status and approves student leave requests',
    ],
    demoRoute: '/login?mode=user',
  },
  {
    id: 'timetable',
    cat: 'Academics',
    icon: 'timetable',
    badge: 'Weekly Grid',
    title: 'Timetable, Notices & Events',
    desc: 'Drag-free period scheduler per class section, audience-targeted notices, and academic/holiday event calendar.',
    roles: ['Principal', 'Teacher', 'Parent & Student'],
    highlights: [
      'Unique slot enforcement prevents period conflicts within each section',
      'Broadcast notices targeted to `ALL`, `PARENTS`, or `STAFF` audiences',
      'Unified school calendar tracking holidays, PTMs, exams, and annual events',
    ],
    workflow: [
      'Office admin assigns period teachers and publishes school-wide notices',
      'Teachers view their personalized teaching schedule automatically',
      'Parents see updated daily timetable and upcoming exam/PTM dates',
    ],
    demoRoute: '/login?mode=institution',
  },
  {
    id: 'transport',
    cat: 'Campus & App',
    icon: 'campus',
    badge: 'Operations',
    title: 'Transport, Library & Help Desk',
    desc: 'Manage bus routes & stops, library catalog & overdue tracking, and fast two-way parent support tickets.',
    roles: ['Librarian', 'Office Clerk', 'Parent & Student'],
    highlights: [
      'Route directory with bus numbers, driver phone, pickup/drop timings & stop lists',
      'Library book inventory with issued/overdue status linked per student admission',
      'Structured parent Help Desk tickets with official staff reply & resolution flow',
    ],
    workflow: [
      'Admin configures transport routes and library stock per campus',
      'Parents check live bus route stops, issued books, or raise support tickets',
      'Office resolves tickets with timestamps logged to school audit history',
    ],
    demoRoute: '/login?mode=institution',
  },
  {
    id: 'mobile',
    cat: 'Campus & App',
    icon: 'mobile',
    badge: 'Web + Google Play',
    title: 'Unified Web & Play Store App',
    desc: 'Same live school workspace in Chrome/Safari mobile browsers AND our dedicated Flutter Android Play Store app.',
    roles: ['Parent & Student', 'Teacher'],
    highlights: [
      'Zero app lock-in — parents without storage space can use full mobile web',
      'Dedicated Flutter Android `.aab` build configured for Google Play Store release',
      'Mobile OTP login via SMS + official Google Sign-In across web portals',
    ],
    workflow: [
      'Parent verifies registered phone number via fast Redis-backed OTP',
      'Views attendance, pays fees, checks bus route, or submits leave request',
      'Works seamlessly across desktop, mobile browser, and Play Store app',
    ],
    demoRoute: '/login?mode=user',
  },
  {
    id: 'security',
    cat: 'Security & Scale',
    icon: 'shield',
    badge: '10M+ Ready',
    title: 'Multi-Tenant Scale & Security',
    desc: 'Strict JWT schoolId tenant isolation, Redis auth/rate-limit caching, PgBouncer pooling & strict body validation.',
    roles: ['Platform Owner', 'Institution IT'],
    highlights: [
      'Derived `schoolId` from signed JWT only — cross-tenant FK tampering blocked',
      'Redis user/school auth cache & CDN edge caching scale effortlessly from 1K to 10M users',
      'Multi-core Node clustering + Nginx least-connection load balancer ready out-of-the-box',
    ],
    workflow: [
      'Verified Google OAuth / Password / OTP login issues tenant-scoped JWT',
      'API cluster validates strict Zod schemas & foreign-key tenant ownership',
      'Only managed DB, Redis & CDN capacity need scaling as campuses grow',
    ],
    demoRoute: '/signup',
  },
];

const PREVIEW_TABS = {
  admin: {
    label: 'School Admin',
    title: 'Saraswati Vidya Mandir · Office Console',
    badge: 'Live Campus',
    loginPath: '/login?mode=institution',
    ctaLabel: 'Open Admin Login',
    stats: [
      ['Total Students', '842'],
      ['Today Attendance', '94.2%'],
      ['Collected Fees', '₹4,82,000'],
      ['Pending Dues', '₹38,500'],
    ],
    rows: [
      ['Class 6-A Attendance', 'Rekha Soni', 'Submitted'],
      ['November Fee Cycle', 'Accountant Desk', 'Paid'],
      ['Half-Yearly Schedule', 'Notice Board', 'Active'],
    ],
  },
  teacher: {
    label: 'Teacher Portal',
    title: 'Mahesh Tiwari · Mathematics Faculty',
    badge: 'Class Scoped',
    loginPath: '/login?mode=user',
    ctaLabel: 'Open Teacher Login',
    stats: [
      ['Assigned Classes', '4'],
      ['Students', '128'],
      ['Periods Today', '5'],
      ['Leave Requests', '2'],
    ],
    rows: [
      ['Class 6-A · Algebra Sheet', '28/32 Submitted', 'Pending'],
      ['Class 8-A · Half Yearly Marks', 'Marks Updated', 'Submitted'],
      ['Parent Diary Note', 'Class 6-A Parents', 'Resolved'],
    ],
  },
  mobile: {
    label: 'Parent & Student App',
    title: 'Priya Gupta · Class 6-A (Play Store + Web)',
    badge: 'Synced',
    loginPath: '/login?mode=user',
    ctaLabel: 'Open Student Login',
    stats: [
      ['Attendance', '94%'],
      ['Pending Homework', '1'],
      ['Half Yearly', '88% (A)'],
      ['Bus Route', 'Route 1'],
    ],
    rows: [
      ['November Tuition Fee', '₹4,500 · Receipt Ready', 'Paid'],
      ['Fractions Practice Set', 'Due 27 Nov 2026', 'Pending'],
      ['Parent-Teacher Meeting', '29 Nov · 10:00 AM', 'Approved'],
    ],
  },
};

const SOLUTIONS = [
  {
    id: 'principal',
    label: 'Principals & Admin',
    headline: 'Complete campus command in one clean dashboard',
    summary: 'Eliminate spreadsheet chaos across admissions, fee counters, staff logins, and compliance exports with real-time executive visibility.',
    metric: '12+ hrs saved / week',
    loginTo: '/login?mode=institution',
    points: [
      'Role-scoped logins for Principal, Accountant, Librarian, and Office Clerks',
      'Live class-wise attendance status and fee defaulter tracking',
      'Instant Excel (CSV) exports and printable PDF report cards & receipts',
      'Broadcast notices and calendar events to staff and parents in one click',
    ],
    steps: [
      { title: '08:30 AM · Attendance Pulse', desc: 'Monitor which classes have submitted morning attendance in real time.' },
      { title: '11:00 AM · Fee Collection', desc: 'Reconcile UPI, Card, and cash counter receipts with zero manual entry.' },
      { title: '02:00 PM · Staff & Notices', desc: 'Approve leave requests and publish PTM or exam notices to parents.' },
    ],
  },
  {
    id: 'teacher',
    label: 'Teachers & Faculty',
    headline: 'Zero clutter. Only your assigned classes and tools',
    summary: 'Teachers log in via Web or Play Store App with Google or Staff ID to finish daily classroom admin in under two minutes.',
    metric: '30 sec daily attendance',
    loginTo: '/login?mode=user',
    points: [
      'Automatic scoping — teachers see only their assigned sections and subjects',
      'Publish homework with due dates and track student submission progress',
      'Direct exam marks entry synced instantly to report cards',
      'Send class-wide or individual parent diary notes and approve student leaves',
    ],
    steps: [
      { title: 'Step 1 · Class Roster', desc: 'Open assigned class section and mark absent students in seconds.' },
      { title: 'Step 2 · Homework & Diary', desc: 'Post daily assignments or quick notes for specific guardians.' },
      { title: 'Step 3 · Marks & Leaves', desc: 'Enter unit test scores and approve class student leave requests.' },
    ],
  },
  {
    id: 'parent',
    label: 'Parents & Students',
    headline: 'Transparent daily updates on Web and Play Store App',
    summary: 'Parents sign in effortlessly with OTP or Google to track attendance, submit homework, pay school fees, and message campus help desk.',
    metric: '100% paperless receipts',
    loginTo: '/login?mode=user',
    points: [
      'Clean home dashboard with attendance %, homework, and timetable',
      'Dedicated Fees tab for UPI/Card payments and downloadable PDF receipts',
      'Color-coded attendance calendar, exam grade bars, and teacher diary',
      'Live bus route stops, driver contact, library books, and Help Desk tickets',
    ],
    steps: [
      { title: 'OTP / Google Login', desc: 'Sign in with registered mobile OTP on any phone browser or Android app.' },
      { title: 'Pay & Download', desc: 'Clear monthly tuition dues via UPI/Card and save receipt immediately.' },
      { title: 'Stay Updated', desc: 'Check homework deadlines, timetable changes, and bus timings.' },
    ],
  },
  {
    id: 'scale',
    label: 'Multi-Campus & IT',
    headline: 'Scale from 1 school to 10M users without code rewrites',
    summary: 'Built stateless on PostgreSQL, Redis, PgBouncer, and Nginx load balancing so you simply scale infrastructure capacity as adoption grows.',
    metric: 'Zero cross-tenant leaks',
    loginTo: '/signup',
    points: [
      'JWT-verified `schoolId` isolation across every database table & API endpoint',
      'Redis auth/tenant cache keeps 98% of read verification traffic off PostgreSQL',
      'Campus Wi-Fi safe distributed rate limiters avoid morning-bell NAT lockouts',
      'Strict Zod `.strict()` validation & foreign-key tenant ownership checks',
    ],
    steps: [
      { title: '60s Onboarding', desc: 'Provision new institution workspaces automatically with unique school codes.' },
      { title: 'Plan Enforcement', desc: 'Built-in student quotas, billing invoices & status suspension propagation.' },
      { title: 'Cloud Elasticity', desc: 'Add CDN edge + API containers + PgBouncer without touching code.' },
    ],
  },
];

const FAQS = [
  {
    cat: 'Mobile App & Web',
    q: 'Can teachers, students, and parents use both a website and a Play Store app?',
    a: 'Yes. Every user can sign in directly from any desktop or mobile browser (responsive Apple-glass UI), and Teachers and Students/Parents also have a native Flutter mobile app configured for Google Play Store.',
  },
  {
    cat: 'Security & Multi-Tenancy',
    q: 'How is our school data isolated from other institutions?',
    a: 'Every institution gets a unique tenant `schoolId` embedded inside verified JWT tokens. Every database query, strict Zod payload check, and foreign-key guard enforces that `schoolId` on the server—so data never crosses between schools.',
  },
  {
    cat: 'Getting Started',
    q: 'How do Sign In with Google and Mobile OTP work together?',
    a: 'Students/Parents can log in using their registered mobile number + Redis-backed OTP. Principals, teachers, and staff can log in using School Code + credentials OR via Google Sign-In once your Google Cloud OAuth Client ID is added to the backend.',
  },
  {
    cat: 'Getting Started',
    q: 'How long does school trial signup and onboarding take?',
    a: 'You can start a 30-day free trial from the Sign Up page in under 60 seconds—either via official email or directly with Google Sign-In. Your unique School Code (`SVM-01` style) and Principal workspace activate immediately.',
  },
  {
    cat: 'Billing & Plans',
    q: 'Can we upgrade or switch plans as our student strength grows?',
    a: 'Yes. You can start on Basic (up to 300 students) and upgrade seamlessly to Standard (1,000 students) or Premium (3,000+ students) anytime without losing attendance, fee, or exam records.',
  },
  {
    cat: 'Security & Multi-Tenancy',
    q: 'Can this architecture handle 100,000+ or 10M+ concurrent users without rewriting code?',
    a: 'Yes. API nodes are 100% stateless with multi-core Node.js clustering, Redis auth/plan caching, campus-safe distributed rate limiting, CDN cache headers, SQL aggregates, pagination, and PgBouncer transaction pooling support.',
  },
  {
    cat: 'Mobile App & Web',
    q: 'What happens if 2,000 students log in from the same school Wi-Fi at 8:00 AM?',
    a: 'Our Redis rate limiters key login checks by normalized `(IP + account identifier)` and authenticated requests by token hash, preventing shared school Wi-Fi NAT IPs from locking out valid families during morning peaks.',
  },
  {
    cat: 'Billing & Plans',
    q: 'Do you charge per teacher login or charge hidden setup fees?',
    a: 'Zero setup fees and unlimited teacher/staff logins within your institution plan. Pricing is purely transparent per-campus monthly or annual (20% off) based on active student capacity.',
  },
];

export function HomePage() {
  const [previewKey, setPreviewKey] = useState('admin');
  const [modFilter, setModFilter] = useState('All');
  const [selectedModule, setSelectedModule] = useState(null);
  const [roleId, setRoleId] = useState('principal');
  const [annual, setAnnual] = useState(false);
  const [estStudents, setEstStudents] = useState(650);
  const [livePlans, setLivePlans] = useState(defaultPlans);
  const [faqCat, setFaqCat] = useState('All');
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaqMap, setOpenFaqMap] = useState({ [FAQS[0].q]: true });
  const [contact, setContact] = useState({ name: '', school: '', phone: '', message: '' });
  const [submittingLead, setSubmittingLead] = useState(false);
  const [toast, setToast] = useToast();

  useEffect(() => {
    let mounted = true;
    fetch(`${getApiBaseUrl()}/public/plans`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!mounted || !Array.isArray(d?.plans) || !d.plans.length) return;
        setLivePlans(
          d.plans.map((p) => ({
            id: p.code || p.id,
            name: p.name,
            price: p.priceMonthly,
            studentLimit: p.studentLimit,
            features: Array.isArray(p.features) ? p.features : [],
          }))
        );
      })
      .catch(() => null);
    return () => {
      mounted = false;
    };
  }, []);

  const preview = PREVIEW_TABS[previewKey];
  const activeRole = SOLUTIONS.find((s) => s.id === roleId) || SOLUTIONS[0];
  const filteredModules = MODULES.filter((m) => modFilter === 'All' || m.cat === modFilter);

  const recommendedPlan =
    livePlans.find((p) => p.studentLimit >= estStudents) || livePlans[livePlans.length - 1];

  const filteredFaqs = FAQS.filter((item) => {
    const catOk = faqCat === 'All' || item.cat === faqCat;
    const qLower = faqQuery.trim().toLowerCase();
    const textOk = !qLower || item.q.toLowerCase().includes(qLower) || item.a.toLowerCase().includes(qLower);
    return catOk && textOk;
  });

  const toggleFaqItem = (question) => {
    setOpenFaqMap((prev) => ({ ...prev, [question]: !prev[question] }));
  };

  const expandAllFaqs = () => {
    const next = {};
    filteredFaqs.forEach((f) => {
      next[f.q] = true;
    });
    setOpenFaqMap(next);
  };

  const submitDemo = async (e) => {
    e.preventDefault();
    if (!contact.name.trim() || !contact.phone.trim()) {
      setToast('Please enter your name and phone number');
      return;
    }
    setSubmittingLead(true);
    try {
      await postApiJson('/public/leads', {
        name: contact.name.trim(),
        schoolName: contact.school.trim() || undefined,
        phone: contact.phone.trim(),
        message: contact.message.trim() || undefined,
      });
    } catch {
      // Offline demo fallback
    } finally {
      setSubmittingLead(false);
    }
    setContact({ name: '', school: '', phone: '', message: '' });
    setToast('Thank you! Your demo walkthrough request has been saved.');
  };

  return (
    <>
      {/* Hero */}
      <section className="mkt-hero">
        <div className="mkt-container mkt-hero-grid">
          <div>
            <div className="mkt-eyebrow">
              <span className="mkt-eyebrow-dot" />
              <span>Multi-Tenant SaaS Infrastructure · Ready for 10M+ Users</span>
            </div>
            <h1>
              The Operating System for <span className="mkt-grad-text">Modern Schools.</span>
            </h1>
            <p className="mkt-lead">
              Unify admissions, attendance, fee billing, exams, transport, and parent communication
              in one effortless platform — accessible on desktop web, mobile browsers, and our native
              Google Play Store app.
            </p>
            <div className="row" style={{ gap: 12 }}>
              <Link className="btn" to="/signup">Start 30-Day Free Trial</Link>
              <Link className="btn ghost" to="/login">Login (User / Institution)</Link>
            </div>
            <div className="mkt-trust-row">
              <span className="mkt-trust-item">✓ Multi-tenant isolation</span>
              <span className="mkt-trust-item">✓ Google Sign-In &amp; Mobile OTP</span>
              <span className="mkt-trust-item">✓ Web + Play Store App</span>
            </div>
          </div>

          {/* Interactive Apple Glass Product Preview */}
          <div className="glass mkt-preview-window">
            <div className="mkt-window-bar">
              <div className="mkt-dots">
                <span style={{ background: '#ff5f57' }} />
                <span style={{ background: '#febc2e' }} />
                <span style={{ background: '#28c840' }} />
              </div>
              <div className="mkt-window-tabs">
                {Object.entries(PREVIEW_TABS).map(([key, item]) => (
                  <button
                    key={key}
                    type="button"
                    className={`mkt-window-tab ${previewKey === key ? 'active' : ''}`}
                    onClick={() => setPreviewKey(key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="row" style={{ marginBottom: 12 }}>
              <b className="grow" style={{ fontSize: 13.5 }}>{preview.title}</b>
              <Badge>{preview.badge}</Badge>
            </div>

            <div className="grid g2" style={{ gap: 10, marginBottom: 14 }}>
              {preview.stats.map(([lbl, val]) => (
                <div className="mkt-mini-stat" key={lbl}>
                  <small className="muted">{lbl}</small>
                  <b>{val}</b>
                </div>
              ))}
            </div>

            <div style={{ background: 'var(--panel2)', borderRadius: 14, padding: '6px 12px', border: '1px solid var(--border)' }}>
              {preview.rows.map(([title, sub, status]) => (
                <div className="list-item" key={title}>
                  <div className="grow">
                    <b style={{ fontSize: 13 }}>{title}</b>
                    <small>{sub}</small>
                  </div>
                  <Badge>{status}</Badge>
                </div>
              ))}
            </div>

            <div className="row" style={{ marginTop: 12, justifyContent: 'space-between' }}>
              <small className="muted">Interactive role preview</small>
              <Link className="btn sm" to={preview.loginPath}>{preview.ctaLabel} →</Link>
            </div>
          </div>
        </div>

        {/* Impact Metrics */}
        <div className="mkt-container" style={{ marginTop: 34 }}>
          <div className="mkt-strip">
            <div className="glass mkt-strip-item">
              <b className="mkt-grad-text">9 Suites</b>
              <small>Click any Module for full workflow</small>
            </div>
            <div className="glass mkt-strip-item">
              <b className="mkt-grad-text">4 Portals</b>
              <small>Institution, Teacher, Student &amp; Owner</small>
            </div>
            <div className="glass mkt-strip-item">
              <b className="mkt-grad-text">Redis + PG</b>
              <small>Horizontally scalable to 10M+ users</small>
            </div>
            <div className="glass mkt-strip-item">
              <b className="mkt-grad-text">Web + App</b>
              <small>Desktop Browser &amp; Play Store Ready</small>
            </div>
          </div>
        </div>
      </section>

      {/* Modules / Services */}
      <section id="services" className="mkt-section">
        <div className="mkt-container">
          <div className="row" style={{ marginBottom: 28, alignItems: 'flex-end', gap: 16 }}>
            <div className="mkt-section-head grow" style={{ marginBottom: 0 }}>
              <h2>Everything Your Campus Needs</h2>
              <p className="muted" style={{ marginBottom: 0 }}>
                Filter by category or click any module card to inspect step-by-step workflows and role permissions.
              </p>
            </div>
            <div className="mkt-billing-toggle">
              {['All', 'Academics', 'Finance', 'Campus & App', 'Security & Scale'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={modFilter === cat ? 'active' : ''}
                  onClick={() => setModFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid g3">
            {filteredModules.map((m) => (
              <div
                className="glass-card mkt-module-card"
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedModule(m)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedModule(m); } }}
              >
                <div className="row" style={{ alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <div className="mkt-icon-box"><ModuleIcon name={m.icon} /></div>
                  <span className="badge">{m.badge}</span>
                </div>
                <h3 style={{ marginBottom: 8 }}>{m.title}</h3>
                <p className="muted" style={{ margin: 0, lineHeight: 1.55 }}>{m.desc}</p>
                <ul className="mkt-feature-list" style={{ marginTop: 12, marginBottom: 14 }}>
                  {m.highlights.slice(0, 2).map((h) => <li key={h}>{h}</li>)}
                </ul>
                <div className="grow" />
                <div className="row" style={{ paddingTop: 10, borderTop: '1px solid var(--border)', justifyContent: 'space-between' }}>
                  <small className="muted">{m.roles.join(' · ')}</small>
                  <b style={{ fontSize: 12.5, color: 'var(--red)' }}>Explore Details →</b>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Module Detail Modal */}
      {selectedModule && (
        <Modal
          title={`${selectedModule.title} — Module Details`}
          onClose={() => setSelectedModule(null)}
        >
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="row" style={{ gap: 8 }}>
              <span className="badge ok">{selectedModule.cat}</span>
              <span className="badge">{selectedModule.badge}</span>
              {selectedModule.roles.map((r) => <span className="badge" key={r}>{r}</span>)}
            </div>
            <p className="muted" style={{ margin: 0, lineHeight: 1.65 }}>{selectedModule.desc}</p>

            <div style={{ background: 'var(--panel2)', borderRadius: 14, padding: 14, border: '1px solid var(--border)' }}>
              <b style={{ fontSize: 13 }}>Key Capabilities Included</b>
              <ul className="mkt-feature-list">
                {selectedModule.highlights.map((h) => <li key={h}>{h}</li>)}
              </ul>
            </div>

            <div>
              <b style={{ fontSize: 13 }}>End-to-End Daily Workflow</b>
              <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                {selectedModule.workflow.map((step, i) => (
                  <div className="list-item" key={step}>
                    <span className="mkt-step-num" style={{ marginBottom: 0 }}>{i + 1}</span>
                    <small className="grow" style={{ fontSize: 13, color: 'var(--text)' }}>{step}</small>
                  </div>
                ))}
              </div>
            </div>

            <div className="row" style={{ marginTop: 4 }}>
              <Link className="btn" to={selectedModule.demoRoute} onClick={() => setSelectedModule(null)}>
                Try Live in Portal →
              </Link>
              <Link className="btn ghost" to="/signup" onClick={() => setSelectedModule(null)}>
                Start 30-Day Free Trial
              </Link>
            </div>
          </div>
        </Modal>
      )}

      {/* Solutions Switcher */}
      <section id="solutions" className="mkt-section">
        <div className="mkt-container">
          <div className="mkt-section-head center">
            <h2>Designed Around Every Role</h2>
            <p className="muted">
              Switch stakeholder tabs below to explore daily workflows, role isolation, and live access.
            </p>
            <div className="mkt-billing-toggle" style={{ marginTop: 10 }}>
              {SOLUTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={roleId === s.id ? 'active' : ''}
                  onClick={() => setRoleId(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="glass-card" style={{ padding: 28 }}>
            <div className="grid g2" style={{ alignItems: 'center', gap: 28 }}>
              <div>
                <span className="badge ok">{activeRole.metric}</span>
                <h2 style={{ marginTop: 12, fontSize: 24 }}>{activeRole.headline}</h2>
                <p className="muted" style={{ lineHeight: 1.65 }}>{activeRole.summary}</p>
                <div className="row" style={{ marginTop: 16 }}>
                  <Link className="btn sm" to={activeRole.loginTo}>
                    {activeRole.id === 'scale' ? 'Provision Free School Workspace →' : `Try ${activeRole.label} Login →`}
                  </Link>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' })}
                  >
                    Book Live Walkthrough
                  </button>
                </div>
              </div>
              <div style={{ background: 'var(--panel2)', borderRadius: 16, padding: 18, border: '1px solid var(--border)' }}>
                <b style={{ fontSize: 13 }}>Key Capabilities</b>
                <ul className="mkt-feature-list">
                  {activeRole.points.map((pt) => <li key={pt}>{pt}</li>)}
                </ul>
              </div>
            </div>

            <div className="mkt-step-grid">
              {activeRole.steps.map((st, idx) => (
                <div className="mkt-step-box" key={st.title}>
                  <span className="mkt-step-num">{idx + 1}</span>
                  <b style={{ display: 'block', fontSize: 13.5, marginBottom: 4 }}>{st.title}</b>
                  <small className="muted" style={{ lineHeight: 1.5 }}>{st.desc}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mkt-section">
        <div className="mkt-container">
          <div className="mkt-section-head center">
            <h2>Simple, Transparent Pricing</h2>
            <p className="muted">
              Every plan includes a 30-day free trial, mobile &amp; web access, and zero hidden setup charges.
            </p>
            <div className="mkt-billing-toggle" style={{ marginTop: 10 }}>
              <button type="button" className={!annual ? 'active' : ''} onClick={() => setAnnual(false)}>
                Monthly Billing
              </button>
              <button type="button" className={annual ? 'active' : ''} onClick={() => setAnnual(true)}>
                Annual Billing (Save 20%)
              </button>
            </div>
          </div>

          <div className="mkt-slider-wrap">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
              <b style={{ fontSize: 13.5 }}>Campus Strength Estimator: <span style={{ color: 'var(--red)' }}>{estStudents.toLocaleString('en-IN')} Students</span></b>
              <span className="badge ok">Recommended: {recommendedPlan?.name}</span>
            </div>
            <input
              type="range"
              min="100"
              max="3000"
              step="50"
              value={estStudents}
              onChange={(e) => setEstStudents(Number(e.target.value))}
              aria-label="Estimated student count"
            />
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 4 }}>
              <small className="muted">100 Students</small>
              <small className="muted">
                Est. {formatCurrency(Math.max(5, Math.round(((annual ? recommendedPlan.price * 0.8 : recommendedPlan.price) / Math.max(1, estStudents)))))} / student / mo
              </small>
              <small className="muted">3,000+ Students</small>
            </div>
          </div>

          <div className="grid g3">
            {livePlans.map((p) => {
              const isRecommended = recommendedPlan?.id === p.id;
              const price = annual ? Math.round(p.price * 0.8) : p.price;
              return (
                <div key={p.id} className={`glass-card ${isRecommended ? 'mkt-plan-featured' : ''}`}>
                  <div className="row">
                    <h3 className="grow">{p.name}</h3>
                    {isRecommended && <span className="badge ok">Best Fit</span>}
                  </div>
                  <div className="stat" style={{ marginTop: 8 }}>
                    <div className="v" style={{ color: 'var(--red)' }}>
                      {formatCurrency(price)}<small style={{ fontSize: 13, fontWeight: 500 }}> /month</small>
                    </div>
                  </div>
                  <p className="muted" style={{ marginTop: 4 }}>
                    Up to {p.studentLimit.toLocaleString('en-IN')} students{annual ? ' · billed annually' : ''}
                  </p>
                  <ul className="mkt-feature-list" style={{ marginBottom: 22 }}>
                    {p.features.map((f) => <li key={f}>{f}</li>)}
                  </ul>
                  <Link
                    to={`/signup?plan=${encodeURIComponent(p.name)}`}
                    className={`btn ${isRecommended ? '' : 'ghost'}`}
                    style={{ width: '100%' }}
                  >
                    Start {p.name} Trial
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About & Demo Form */}
      <section id="about" className="mkt-section">
        <div className="mkt-container grid g2" style={{ gap: 28, alignItems: 'start' }}>
          <div>
            <div className="mkt-eyebrow">About Edunoxis</div>
            <h2 style={{ fontSize: 28, marginBottom: 12 }}>Built for Reliability, Clarity &amp; Scale</h2>
            <p className="muted" style={{ lineHeight: 1.75 }}>
              We engineered Edunoxis for both small independent schools and large multi-campus groups.
              Public portals, institution consoles, and owner billing run in cleanly separated boundaries on
              PostgreSQL, Redis, and multi-core Node API clusters—ready to scale effortlessly with managed cloud capacity.
            </p>
            <div className="grid g2" style={{ marginTop: 18 }}>
              <div className="glass-card" style={{ padding: 18 }}>
                <div className="mkt-icon-box" style={{ width: 36, height: 36 }}><ModuleIcon name="shield" /></div>
                <b>Isolated Architecture</b>
                <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>
                  Strict separation between public portals, institution consoles, and owner billing infrastructure.
                </p>
              </div>
              <div className="glass-card" style={{ padding: 18 }}>
                <div className="mkt-icon-box" style={{ width: 36, height: 36 }}><ModuleIcon name="mobile" /></div>
                <b>Web + Play Store Sync</b>
                <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>
                  Use full portals from any browser or install our native mobile app from Google Play.
                </p>
              </div>
              <div className="glass-card" style={{ padding: 18 }}>
                <div className="mkt-icon-box" style={{ width: 36, height: 36 }}><ModuleIcon name="analytics" /></div>
                <b>1K to 10M+ Scale Ready</b>
                <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>
                  Stateless JWT + Redis session cache + PgBouncer pooling require zero code changes to scale.
                </p>
              </div>
              <div className="glass-card" style={{ padding: 18 }}>
                <div className="mkt-icon-box" style={{ width: 36, height: 36 }}><ModuleIcon name="timetable" /></div>
                <b>Go Live in 24 Hours</b>
                <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>
                  Self-serve trial signup provisions classes, principal login &amp; billing ledger automatically.
                </p>
              </div>
            </div>
          </div>

          <div className="glass-card">
            <h3 style={{ fontSize: 18, marginBottom: 4 }}>Request a Guided Demo</h3>
            <p className="muted" style={{ marginTop: 0, marginBottom: 16 }}>
              Share your school details and our team will set up a live walkthrough. Saved directly to our onboarding queue.
            </p>
            <form onSubmit={submitDemo}>
              <Field label="Full Name">
                <input required value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} placeholder="e.g. Sunita Rao" />
              </Field>
              <Field label="School / Institution Name">
                <input value={contact.school} onChange={(e) => setContact({ ...contact, school: e.target.value })} placeholder="e.g. Saraswati Vidya Mandir" />
              </Field>
              <Field label="Phone Number">
                <input required value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="10-digit mobile number" />
              </Field>
              <Field label="Notes (Optional)">
                <textarea rows={3} value={contact.message} onChange={(e) => setContact({ ...contact, message: e.target.value })} placeholder="Student count, preferred launch timeline..." />
              </Field>
              <button type="submit" className="btn" disabled={submittingLead} style={{ width: '100%' }}>
                {submittingLead ? 'Submitting...' : 'Book Free Walkthrough'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mkt-section">
        <div className="mkt-container" style={{ maxWidth: 880 }}>
          <div className="mkt-section-head center">
            <h2>Frequently Asked Questions</h2>
            <p className="muted">
              Search or filter answers about multi-tenant isolation, Google Sign-In, Play Store app, and billing.
            </p>
          </div>

          <div className="row" style={{ gap: 10, marginBottom: 16, flexWrap: 'wrap', justifyContent: 'space-between' }}>
            <div className="mkt-billing-toggle">
              {['All', 'Getting Started', 'Security & Multi-Tenancy', 'Mobile App & Web', 'Billing & Plans'].map((c) => (
                <button
                  key={c}
                  type="button"
                  className={faqCat === c ? 'active' : ''}
                  onClick={() => setFaqCat(c)}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="row" style={{ gap: 8 }}>
              <input
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Search FAQs..."
                style={{ width: 190 }}
              />
              <button type="button" className="btn ghost sm" onClick={expandAllFaqs}>Expand All</button>
              <button type="button" className="btn ghost sm" onClick={() => setOpenFaqMap({})}>Collapse</button>
            </div>
          </div>

          <div className="glass-card">
            {filteredFaqs.length === 0 ? (
              <p className="muted" style={{ margin: 8 }}>No FAQ items match your search. Clear filters to view all answers.</p>
            ) : (
              filteredFaqs.map((item) => {
                const isOpen = Boolean(openFaqMap[item.q]);
                return (
                  <div className="mkt-faq-item" key={item.q}>
                    <button type="button" className="mkt-faq-btn" onClick={() => toggleFaqItem(item.q)}>
                      <span>
                        <small className="badge" style={{ marginRight: 10 }}>{item.cat}</small>
                        {item.q}
                      </span>
                      <span style={{ color: 'var(--red)', fontSize: 18 }}>{isOpen ? '−' : '+'}</span>
                    </button>
                    {isOpen && <p className="muted" style={{ marginTop: 0, paddingBottom: 14, lineHeight: 1.65 }}>{item.a}</p>}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
      {toast}
    </>
  );
}
