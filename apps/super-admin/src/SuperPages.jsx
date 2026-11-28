import { useState } from 'react';
import {
  Badge,
  Bars,
  Card,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  Modal,
  OneTimeSecretBanner,
  PageHead,
  PaginationBar,
  SchoolLogoAvatar,
  Stat,
  Table,
  formatCurrency,
  getSchoolDisplayName,
  useToast,
} from '@school/ui';
import {
  useSuperAuditLogs,
  useSuperDashboard,
  useSuperLeads,
  useSuperMutations,
  useSuperPayments,
  useSuperPlans,
  useSuperSchools,
} from './SuperStore.jsx';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const STATUS_OPTIONS = ['', 'ACTIVE', 'TRIAL', 'SUSPENDED', 'EXPIRED'];

export function SuperDashboard() {
  const { data, isLoading, error, refetch } = useSuperDashboard();
  if (isLoading) return <LoadingState label="Loading platform overview…" rows={5} />;
  if (error) return <ErrorState error={error} onRetry={refetch} title="Could not load platform dashboard" />;

  const stats = data?.stats || {};
  const schools = data?.schools || [];
  const recentInvoices = data?.recentInvoices || [];
  const revenueByMonth = data?.revenueByMonth || [];
  const alerts = schools.filter((s) => s.status !== 'ACTIVE');

  return (
    <>
      <PageHead title="Platform Overview" subtitle="Live multi-tenant telemetry across onboarded institutions" />
      <div className="kpis">
        <Stat label="Total Schools" value={stats.totalSchools ?? 0} hint={`${schools.filter((s) => s.status === 'ACTIVE').length} active`} />
        <Stat label="Total Students" value={Number(stats.totalStudents ?? 0).toLocaleString('en-IN')} hint="Across all tenants" />
        <Stat label="Paid Revenue" value={formatCurrency(stats.totalRevenue ?? 0)} red hint="Collected subscriptions" />
        <Stat label="Trial / Alert" value={stats.trialOrExpired ?? 0} hint="Need onboarding or renewal" />
        <Stat label="Demo Leads" value={stats.leadCount ?? 0} hint="Inbound requests" />
      </div>

      <div className="grid2" style={{ marginBottom: 16 }}>
        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Monthly Revenue Trend (₹ in thousands)</h3>
          {revenueByMonth.length ? <Bars data={revenueByMonth} unit="k" /> : <p className="muted">No paid subscription invoices recorded yet.</p>}
        </Card>
        <Card>
          <h3 style={{ margin: '0 0 12px' }}>Recent Invoices</h3>
          {recentInvoices.length ? (
            recentInvoices.slice(0, 5).map((inv) => (
              <div className="list-item" key={inv.id}>
                <div className="grow">
                  <b>{inv.school?.name || inv.invoiceNo}</b>
                  <small className="muted">{inv.invoiceNo} · {inv.planName} · {fmtDate(inv.issuedAt)}</small>
                </div>
                <strong>{formatCurrency(inv.amount)}</strong>
                <Badge>{inv.status}</Badge>
              </div>
            ))
          ) : (
            <p className="muted">No subscription invoices yet.</p>
          )}
        </Card>
      </div>

      <Card>
        <h3 style={{ margin: '0 0 12px' }}>Trials & Suspended Institutions ({alerts.length})</h3>
        {alerts.length ? (
          <Table
            cols={[
              { key: 'code', label: 'Code' },
              { key: 'name', label: 'School' },
              { key: 'city', label: 'City' },
              { key: 'plan', label: 'Plan', render: (r) => r.plan?.name || '—' },
              { key: 'students', label: 'Students', render: (r) => r._count?.students ?? 0 },
              { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              { key: 'expiryDate', label: 'Expiry', render: (r) => fmtDate(r.expiryDate) },
            ]}
            rows={alerts}
          />
        ) : (
          <p className="muted">All schools are currently active.</p>
        )}
      </Card>
    </>
  );
}

export function SuperSchools() {
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [createdSecret, setCreatedSecret] = useState(null);
  const [form, setForm] = useState({
    name: '',
    displayName: '',
    shortName: '',
    institutionType: 'SCHOOL',
    tagline: '',
    brandColor: '',
    logoUrl: '',
    city: '',
    planName: 'Standard',
    adminName: '',
    adminEmail: '',
    status: 'TRIAL',
  });

  const { data: plansData } = useSuperPlans();
  const { data, isLoading, error, refetch } = useSuperSchools({ page, q, status: statusFilter });
  const { createSchool, updateSchool, toggleSchoolStatus } = useSuperMutations();

  const plans = plansData?.plans || [];
  const schools = data?.schools || [];
  const pagination = data?.pagination;

  const submitSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setQ(searchInput.trim());
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await createSchool.mutateAsync({
        name: form.name.trim(),
        ...(form.displayName.trim() ? { displayName: form.displayName.trim() } : {}),
        ...(form.shortName.trim() ? { shortName: form.shortName.trim().toUpperCase() } : {}),
        institutionType: form.institutionType,
        ...(form.tagline.trim() ? { tagline: form.tagline.trim() } : {}),
        ...(form.brandColor.trim() ? { brandColor: form.brandColor.trim() } : {}),
        ...(form.logoUrl.trim() ? { logoUrl: form.logoUrl.trim() } : {}),
        city: form.city.trim() || '-',
        planName: form.planName,
        adminName: form.adminName.trim() || 'School Principal',
        ...(form.adminEmail.trim() ? { adminEmail: form.adminEmail.trim() } : {}),
        status: form.status,
      });
      setCreatedSecret(res.credentials);
      setAddOpen(false);
      setForm({
        name: '',
        displayName: '',
        shortName: '',
        institutionType: 'SCHOOL',
        tagline: '',
        brandColor: '',
        logoUrl: '',
        city: '',
        planName: plans[0]?.name || 'Standard',
        adminName: '',
        adminEmail: '',
        status: 'TRIAL',
      });
      show(`School ${res.school.code} onboarded`);
    } catch (err) {
      show(err?.message || 'Failed to create school');
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await updateSchool.mutateAsync({
        id: editing.id,
        name: editing.name,
        displayName: editing.displayName?.trim() || null,
        shortName: editing.shortName?.trim().toUpperCase() || null,
        institutionType: editing.institutionType,
        tagline: editing.tagline?.trim() || null,
        brandColor: editing.brandColor?.trim() || null,
        logoUrl: editing.logoUrl?.trim() || null,
        city: editing.city,
        planName: editing.planName,
        status: editing.status,
      });
      setEditing(null);
      show('Institution updated');
    } catch (err) {
      show(err?.message || 'Failed to update school');
    }
  };

  const handleToggle = async (s) => {
    try {
      const res = await toggleSchoolStatus.mutateAsync(s.id);
      show(`${res.school.name} is now ${res.school.status}`);
    } catch (err) {
      show(err?.message || 'Could not update status');
    }
  };

  return (
    <>
      <PageHead title="Institutions" subtitle="Onboard schools, manage plans, and enforce tenant access">
        <button type="button" className="btn" onClick={() => setAddOpen(true)}>+ Onboard School</button>
      </PageHead>

      {createdSecret && (
        <OneTimeSecretBanner
          title={`Principal Credentials for ${createdSecret.schoolCode}`}
          items={[
            { label: 'School Code', value: createdSecret.schoolCode },
            { label: 'Username', value: createdSecret.username },
            { label: 'One-Time Temp Password', value: createdSecret.tempPassword },
          ]}
          onDismiss={() => setCreatedSecret(null)}
        />
      )}

      <Card style={{ marginBottom: 16 }}>
        <form className="row" onSubmit={submitSearch} style={{ gap: 10, flexWrap: 'wrap' }}>
          <input
            className="search"
            placeholder="Search by code, name or city…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={{ flex: 1, minWidth: 220 }}
          />
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt || 'all'} value={opt}>{opt || 'All Statuses'}</option>
            ))}
          </select>
          <button type="submit" className="btn ghost">Search</button>
        </form>
      </Card>

      {isLoading ? (
        <LoadingState label="Loading schools…" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !schools.length ? (
        <EmptyState title="No institutions match the filter" subtitle="Try clearing the search query or onboard a new school." />
      ) : (
        <Card>
          <Table
            pageSize={25}
            cols={[
              { key: 'code', label: 'Code' },
              {
                key: 'name',
                label: 'Institution',
                render: (r) => (
                  <div className="row" style={{ gap: 8 }}>
                    <SchoolLogoAvatar school={r} size={28} />
                    <div>
                      <strong>{getSchoolDisplayName(r)}</strong>
                      <small className="muted" style={{ display: 'block', fontSize: 11 }}>{r.institutionType || 'SCHOOL'}</small>
                    </div>
                  </div>
                ),
              },
              { key: 'city', label: 'City' },
              { key: 'plan', label: 'Plan', render: (r) => r.plan?.name || '—' },
              { key: 'students', label: 'Students', render: (r) => `${r._count?.students ?? 0} / ${r.plan?.studentLimit ?? '-'}` },
              { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              {
                key: 'act',
                label: 'Actions',
                render: (r) => (
                  <div className="row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() =>
                        setEditing({
                          id: r.id,
                          name: r.name,
                          displayName: r.displayName || r.name,
                          shortName: r.shortName || '',
                          institutionType: r.institutionType || 'SCHOOL',
                          tagline: r.tagline || '',
                          brandColor: r.brandColor || '',
                          logoUrl: r.logoUrl || '',
                          city: r.city,
                          planName: r.plan?.name || 'Standard',
                          status: r.status,
                        })
                      }
                    >
                      Edit
                    </button>
                    <button type="button" className="btn ghost sm" onClick={() => handleToggle(r)}>
                      {r.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                    </button>
                  </div>
                ),
              },
            ]}
            rows={schools}
          />
          <PaginationBar pagination={pagination} onPageChange={setPage} />
        </Card>
      )}

      {addOpen && (
        <Modal title="Onboard New Institution" onClose={() => setAddOpen(false)}>
          <form onSubmit={handleCreate}>
            <Field label="School Name">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </Field>
            <div className="row" style={{ gap: 8 }}>
              <div className="grow">
                <Field label="Display Name (Optional)">
                  <input value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} placeholder="Header display title" />
                </Field>
              </div>
              <div className="grow">
                <Field label="Short Name">
                  <input value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value.toUpperCase() })} maxLength={16} placeholder="SVM / NEC" />
                </Field>
              </div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <div className="grow">
                <Field label="Institution Type">
                  <select value={form.institutionType} onChange={(e) => setForm({ ...form, institutionType: e.target.value })}>
                    <option value="SCHOOL">SCHOOL</option>
                    <option value="COLLEGE">COLLEGE</option>
                    <option value="COACHING">COACHING</option>
                  </select>
                </Field>
              </div>
              <div className="grow">
                <Field label="Brand Color (Hex)">
                  <input value={form.brandColor} onChange={(e) => setForm({ ...form, brandColor: e.target.value })} placeholder="#1d4ed8" />
                </Field>
              </div>
            </div>
            <Field label="Tagline (Optional)">
              <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} maxLength={160} placeholder="Excellence in Education" />
            </Field>
            <Field label="Logo URL (https://, non-SVG, optional)">
              <input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://.../crest.png" />
            </Field>
            <Field label="City">
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} required />
            </Field>
            <Field label="Plan">
              <select value={form.planName} onChange={(e) => setForm({ ...form, planName: e.target.value })}>
                {(plans.length ? plans : [{ name: 'Starter' }, { name: 'Standard' }, { name: 'Enterprise' }]).map((p) => (
                  <option key={p.name} value={p.name}>{p.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Principal Name">
              <input value={form.adminName} onChange={(e) => setForm({ ...form, adminName: e.target.value })} placeholder="Dr. Ananya Verma" />
            </Field>
            <Field label="Principal Email (optional)">
              <input type="email" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} />
            </Field>
            <Field label="Initial Status">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="TRIAL">TRIAL</option>
                <option value="ACTIVE">ACTIVE</option>
              </select>
            </Field>
            <button type="submit" className="btn" disabled={createSchool.isPending} style={{ width: '100%' }}>
              {createSchool.isPending ? 'Creating…' : 'Create School & Issue Temp Password'}
            </button>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={handleUpdate}>
            <div className="prelogin-brand" style={{ marginBottom: 12 }}>
              <SchoolLogoAvatar school={editing} size={40} />
              <div>
                <strong>{editing.displayName || editing.name}</strong>
                <div className="muted" style={{ fontSize: 12 }}>{editing.institutionType || 'SCHOOL'}</div>
              </div>
            </div>
            <Field label="Legal Name">
              <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
            </Field>
            <div className="row" style={{ gap: 8 }}>
              <div className="grow">
                <Field label="Display Name">
                  <input value={editing.displayName} onChange={(e) => setEditing({ ...editing, displayName: e.target.value })} />
                </Field>
              </div>
              <div className="grow">
                <Field label="Short Name">
                  <input value={editing.shortName} onChange={(e) => setEditing({ ...editing, shortName: e.target.value.toUpperCase() })} maxLength={16} />
                </Field>
              </div>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <div className="grow">
                <Field label="Institution Type">
                  <select value={editing.institutionType} onChange={(e) => setEditing({ ...editing, institutionType: e.target.value })}>
                    <option value="SCHOOL">SCHOOL</option>
                    <option value="COLLEGE">COLLEGE</option>
                    <option value="COACHING">COACHING</option>
                  </select>
                </Field>
              </div>
              <div className="grow">
                <Field label="Brand Color (Hex)">
                  <input value={editing.brandColor} onChange={(e) => setEditing({ ...editing, brandColor: e.target.value })} placeholder="#1d4ed8" />
                </Field>
              </div>
            </div>
            <Field label="Tagline">
              <input value={editing.tagline} onChange={(e) => setEditing({ ...editing, tagline: e.target.value })} maxLength={160} />
            </Field>
            <Field label="Logo URL (https://, non-SVG)">
              <input value={editing.logoUrl} onChange={(e) => setEditing({ ...editing, logoUrl: e.target.value })} placeholder="https://.../crest.png" />
            </Field>
            <Field label="City">
              <input value={editing.city} onChange={(e) => setEditing({ ...editing, city: e.target.value })} required />
            </Field>
            <Field label="Plan">
              <select value={editing.planName} onChange={(e) => setEditing({ ...editing, planName: e.target.value })}>
                {(plans.length ? plans : [{ name: 'Starter' }, { name: 'Standard' }, { name: 'Enterprise' }]).map((p) => (
                  <option key={p.name} value={p.name}>{p.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })}>
                <option value="TRIAL">TRIAL</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="SUSPENDED">SUSPENDED</option>
                <option value="EXPIRED">EXPIRED</option>
              </select>
            </Field>
            <button type="submit" className="btn" disabled={updateSchool.isPending} style={{ width: '100%' }}>
              {updateSchool.isPending ? 'Saving…' : 'Save Changes'}
            </button>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function SuperPlans() {
  const [toast, show] = useToast();
  const [editing, setEditing] = useState(null);
  const { data, isLoading, error, refetch } = useSuperPlans();
  const { updatePlan } = useSuperMutations();

  if (isLoading) return <LoadingState label="Loading subscription plans…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const plans = data?.plans || [];

  const savePlan = async (e) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await updatePlan.mutateAsync({
        id: editing.id,
        name: editing.name.trim(),
        priceMonthly: Number(editing.priceMonthly),
        studentLimit: Number(editing.studentLimit),
        features: editing.featuresText.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setEditing(null);
      show('Plan updated');
    } catch (err) {
      show(err?.message || 'Failed to update plan');
    }
  };

  return (
    <>
      <PageHead title="Subscription Plans" subtitle="Configure student quotas, pricing tiers, and active features" />
      <div className="grid3">
        {plans.map((p) => (
          <Card key={p.id}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>{p.name}</h3>
              <Badge>{p._count?.schools ?? 0} schools</Badge>
            </div>
            <div className="price" style={{ fontSize: 28, fontWeight: 800, margin: '10px 0' }}>
              {formatCurrency(p.priceMonthly)} <small className="muted" style={{ fontSize: 13 }}>/mo</small>
            </div>
            <p className="muted" style={{ margin: '0 0 10px' }}>Up to {Number(p.studentLimit).toLocaleString('en-IN')} students</p>
            <ul style={{ paddingLeft: 18, margin: '0 0 14px', fontSize: 13 }}>
              {(p.features || []).map((f) => <li key={f}>{f}</li>)}
            </ul>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => setEditing({ ...p, featuresText: (p.features || []).join(', ') })}
            >
              Configure Plan
            </button>
          </Card>
        ))}
      </div>

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={savePlan}>
            <Field label="Plan Name">
              <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
            </Field>
            <Field label="Monthly Price (₹)">
              <input type="number" min={0} value={editing.priceMonthly} onChange={(e) => setEditing({ ...editing, priceMonthly: e.target.value })} required />
            </Field>
            <Field label="Student Limit">
              <input type="number" min={1} value={editing.studentLimit} onChange={(e) => setEditing({ ...editing, studentLimit: e.target.value })} required />
            </Field>
            <Field label="Features (comma-separated)">
              <textarea rows={3} value={editing.featuresText} onChange={(e) => setEditing({ ...editing, featuresText: e.target.value })} />
            </Field>
            <button type="submit" className="btn" disabled={updatePlan.isPending} style={{ width: '100%' }}>
              {updatePlan.isPending ? 'Saving…' : 'Save Plan'}
            </button>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function SuperPayments() {
  const [toast, show] = useToast();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [invForm, setInvForm] = useState({ schoolId: '', planName: 'Standard', amount: 9999, status: 'OVERDUE' });

  const { data: schoolsData } = useSuperSchools({ page: 1 });
  const { data: plansData } = useSuperPlans();
  const { data, isLoading, error, refetch } = useSuperPayments({ page, status: statusFilter });
  const { createInvoice, markInvoicePaid } = useSuperMutations();

  const payments = data?.payments || [];
  const pagination = data?.pagination;
  const schools = schoolsData?.schools || [];
  const plans = plansData?.plans || [];

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await createInvoice.mutateAsync({
        schoolId: invForm.schoolId || schools[0]?.id,
        planName: invForm.planName,
        amount: Number(invForm.amount),
        status: invForm.status,
      });
      setCreateOpen(false);
      show('Subscription invoice generated');
    } catch (err) {
      show(err?.message || 'Failed to generate invoice');
    }
  };

  const handleMarkPaid = async (id) => {
    try {
      await markInvoicePaid.mutateAsync(id);
      show('Invoice marked as PAID');
    } catch (err) {
      show(err?.message || 'Failed to update invoice');
    }
  };

  return (
    <>
      <PageHead title="Billing & Invoices" subtitle="Manage school SaaS subscription invoices">
        <button
          type="button"
          className="btn"
          onClick={() => {
            setInvForm({
              schoolId: schools[0]?.id || '',
              planName: plans[0]?.name || 'Standard',
              amount: plans[0]?.priceMonthly || 9999,
              status: 'OVERDUE',
            });
            setCreateOpen(true);
          }}
        >
          + Create Invoice
        </button>
      </PageHead>

      <div className="pills">
        {['', 'PAID', 'OVERDUE'].map((st) => (
          <button key={st || 'all'} type="button" className={statusFilter === st ? 'on' : ''} onClick={() => { setStatusFilter(st); setPage(1); }}>
            {st || 'All Invoices'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <LoadingState label="Loading invoices…" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !payments.length ? (
        <EmptyState title="No subscription invoices found" />
      ) : (
        <Card>
          <Table
            pageSize={25}
            cols={[
              { key: 'invoiceNo', label: 'Invoice #' },
              { key: 'school', label: 'School', render: (r) => r.school?.name || '—' },
              { key: 'planName', label: 'Plan' },
              { key: 'amount', label: 'Amount', render: (r) => formatCurrency(r.amount) },
              { key: 'issuedAt', label: 'Issued', render: (r) => fmtDate(r.issuedAt) },
              { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              {
                key: 'act',
                label: 'Action',
                render: (r) =>
                  r.status !== 'PAID' ? (
                    <button type="button" className="btn sm" onClick={() => handleMarkPaid(r.id)}>
                      Mark Paid
                    </button>
                  ) : (
                    <small className="muted">Paid {fmtDate(r.paidAt)}</small>
                  ),
              },
            ]}
            rows={payments}
          />
          <PaginationBar pagination={pagination} onPageChange={setPage} />
        </Card>
      )}

      {createOpen && (
        <Modal title="Generate Subscription Invoice" onClose={() => setCreateOpen(false)}>
          <form onSubmit={handleCreate}>
            <Field label="School">
              <select value={invForm.schoolId} onChange={(e) => setInvForm({ ...invForm, schoolId: e.target.value })} required>
                {schools.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
            </Field>
            <Field label="Plan">
              <select value={invForm.planName} onChange={(e) => setInvForm({ ...invForm, planName: e.target.value })}>
                {(plans.length ? plans : [{ name: 'Starter' }, { name: 'Standard' }, { name: 'Enterprise' }]).map((p) => (
                  <option key={p.name} value={p.name}>{p.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Amount (₹)">
              <input type="number" min={0} value={invForm.amount} onChange={(e) => setInvForm({ ...invForm, amount: e.target.value })} required />
            </Field>
            <Field label="Initial Status">
              <select value={invForm.status} onChange={(e) => setInvForm({ ...invForm, status: e.target.value })}>
                <option value="OVERDUE">OVERDUE</option>
                <option value="PAID">PAID</option>
              </select>
            </Field>
            <button type="submit" className="btn" disabled={createInvoice.isPending} style={{ width: '100%' }}>
              {createInvoice.isPending ? 'Generating…' : 'Create Invoice'}
            </button>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function SuperLeads() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useSuperLeads({ page });
  if (isLoading) return <LoadingState label="Loading demo leads…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const leads = data?.leads || [];
  return (
    <>
      <PageHead title="Demo & Contact Leads" subtitle="Prospective school inquiries submitted from the marketing portal" />
      {!leads.length ? (
        <EmptyState title="No demo leads yet" />
      ) : (
        <Card>
          <Table
            pageSize={25}
            cols={[
              { key: 'name', label: 'Contact Name' },
              { key: 'schoolName', label: 'School', render: (r) => r.schoolName || '—' },
              { key: 'phone', label: 'Phone' },
              { key: 'message', label: 'Notes', render: (r) => r.message || '—' },
              { key: 'createdAt', label: 'Submitted', render: (r) => fmtDate(r.createdAt) },
            ]}
            rows={leads}
          />
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}
    </>
  );
}

export function SuperAuditLogs() {
  const [page, setPage] = useState(1);
  const [schoolId, setSchoolId] = useState('');
  const { data: schoolsData } = useSuperSchools({ page: 1 });
  const { data, isLoading, error, refetch } = useSuperAuditLogs({ page, schoolId });

  if (isLoading) return <LoadingState label="Loading security audit logs…" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const logs = data?.logs || [];
  const schools = schoolsData?.schools || [];

  return (
    <>
      <PageHead title="Security Audit Logs" subtitle="Immutable platform and tenant security events">
        <select value={schoolId} onChange={(e) => { setSchoolId(e.target.value); setPage(1); }}>
          <option value="">All Tenants & Platform</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
          ))}
        </select>
      </PageHead>
      {!logs.length ? (
        <EmptyState title="No audit events match filter" />
      ) : (
        <Card>
          <Table
            pageSize={50}
            cols={[
              { key: 'createdAt', label: 'Time', render: (r) => new Date(r.createdAt).toLocaleString('en-IN') },
              { key: 'action', label: 'Action', render: (r) => <Badge>{r.action}</Badge> },
              { key: 'actorRole', label: 'Role', render: (r) => r.actorRole || '—' },
              { key: 'entity', label: 'Target', render: (r) => `${r.entity} (${String(r.entityId || '').slice(0, 8)})` },
              { key: 'ip', label: 'IP', render: (r) => r.ip || '—' },
            ]}
            rows={logs}
          />
          <PaginationBar pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}
    </>
  );
}
