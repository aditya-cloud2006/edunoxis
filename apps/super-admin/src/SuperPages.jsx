import { useState } from 'react';
import { Link } from 'react-router-dom';
import { revenueByMonth } from '@school/shared';
import {
  Badge, Bars, Card, Field, Modal, PageHead, Stat, Table, downloadCsv, formatCurrency, useToast,
} from '@school/ui';
import { useSuper } from './SuperStore.jsx';

export function SuperDashboard() {
  const { schools, plans, payments } = useSuper();
  const totalStudents = schools.reduce((a, s) => a + (Number(s.students) || 0), 0);
  const totalRevenue = payments.filter((p) => p.status === 'Paid').reduce((a, p) => a + p.amount, 0);
  const trialOrExpired = schools.filter((s) => s.status !== 'Active').length;

  return (
    <>
      <PageHead title="Super Admin Dashboard" subtitle="Platform-wide SaaS metrics and tenant overview">
        <Link className="btn ghost sm" to="/schools">Manage Schools</Link>
      </PageHead>
      <div className="grid g4">
        <Stat label="Total Schools" value={schools.length} />
        <Stat label="Total Students" value={totalStudents.toLocaleString('en-IN')} />
        <Stat label="Collected Revenue" value={formatCurrency(totalRevenue)} red />
        <Stat label="Trial / Expired" value={trialOrExpired} />
      </div>
      <div className="grid g2" style={{ marginTop: 14 }}>
        <Card>
          <h3>Monthly Revenue (₹ in thousands)</h3>
          <Bars data={revenueByMonth} unit="k" />
        </Card>
        <Card>
          <h3>Schools by Subscription Plan</h3>
          <div style={{ marginTop: 12 }}>
            {plans.map((p) => {
              const count = schools.filter((s) => s.plan === p.name).length;
              return (
                <div key={p.id} style={{ marginBottom: 14 }}>
                  <div className="row">
                    <span>{p.name}</span>
                    <div className="grow" />
                    <small>{count} schools</small>
                  </div>
                  <div className="progress">
                    <i style={{ width: `${schools.length ? (count / schools.length) * 100 : 0}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
      <Card style={{ marginTop: 14 }}>
        <div className="row" style={{ marginBottom: 8 }}>
          <h3 className="grow">Recently Onboarded Schools</h3>
          <Link to="/schools" className="muted">View all →</Link>
        </div>
        <Table
          pageSize={5}
          cols={[
            { label: 'School', render: (r) => <b>{r.name}</b> },
            { label: 'City', key: 'city' },
            { label: 'Plan', key: 'plan' },
            { label: 'Students', key: 'students', numeric: true },
            { label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
          ]}
          rows={schools.slice(0, 5)}
        />
      </Card>
    </>
  );
}

export function Schools() {
  const { schools, plans, actions } = useSuper();
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState({ name: '', city: '', plan: 'Standard', admin: '', students: '' });
  const [toast, setToast] = useToast();

  const rows = schools.filter(
    (s) =>
      (statusFilter === 'All' || s.status === statusFilter) &&
      (s.name + s.city + s.plan).toLowerCase().includes(q.toLowerCase())
  );

  const add = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setToast('Please enter a school name');
    actions.addSchool(form);
    setOpen(false);
    setForm({ name: '', city: '', plan: 'Standard', admin: '', students: '' });
    setToast('School onboarded and initial invoice generated');
  };

  const saveEdit = (e) => {
    e.preventDefault();
    if (!editItem.name.trim()) return setToast('School name is required');
    actions.updateSchool(editItem.id, {
      name: editItem.name.trim(),
      city: editItem.city.trim(),
      plan: editItem.plan,
      students: Math.max(0, Number(editItem.students) || 0),
      status: editItem.status,
      expiry: editItem.expiry,
    });
    setEditItem(null);
    setToast('School details updated');
  };

  return (
    <>
      <PageHead title="Schools" subtitle={`${rows.length} tenant institutions`}>
        <input className="search" placeholder="Search school, city, or plan" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="fit" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Trial">Trial</option>
          <option value="Expired">Expired</option>
        </select>
        <button type="button" className="btn" onClick={() => setOpen(true)}>+ Add School</button>
      </PageHead>
      <Card>
        <Table
          cols={[
            { label: 'School', render: (r) => <b>{r.name}</b> },
            { label: 'City', key: 'city' },
            { label: 'Plan', key: 'plan' },
            { label: 'Students', key: 'students', numeric: true },
            { label: 'Valid Until', key: 'expiry' },
            { label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
            {
              label: 'Actions',
              render: (r) => (
                <div className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn ghost sm" onClick={() => setEditItem({ ...r })}>Edit</button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => {
                      actions.toggleSchoolStatus(r.id);
                      setToast(r.status === 'Active' ? 'School suspended' : 'School activated');
                    }}
                  >
                    {r.status === 'Active' ? 'Suspend' : 'Activate'}
                  </button>
                </div>
              ),
            },
          ]}
          rows={rows}
        />
      </Card>
      {open && (
        <Modal title="Onboard New School" onClose={() => setOpen(false)}>
          <form onSubmit={add}>
            <Field label="School Name"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Navodaya Public School" /></Field>
            <Field label="City"><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="e.g. Indore" /></Field>
            <Field label="Admin Email"><input type="email" value={form.admin} onChange={(e) => setForm({ ...form, admin: e.target.value })} placeholder="principal@school.edu" /></Field>
            <Field label="Estimated Students"><input type="number" min="0" value={form.students} onChange={(e) => setForm({ ...form, students: e.target.value })} placeholder="0" /></Field>
            <Field label="Subscription Plan">
              <select value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}>
                {plans.map((p) => <option key={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <div className="row"><button type="submit" className="btn">Save School</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
          </form>
        </Modal>
      )}
      {editItem && (
        <Modal title="Edit School" onClose={() => setEditItem(null)}>
          <form onSubmit={saveEdit}>
            <Field label="School Name"><input required value={editItem.name} onChange={(e) => setEditItem({ ...editItem, name: e.target.value })} /></Field>
            <Field label="City"><input value={editItem.city} onChange={(e) => setEditItem({ ...editItem, city: e.target.value })} /></Field>
            <Field label="Plan">
              <select value={editItem.plan} onChange={(e) => setEditItem({ ...editItem, plan: e.target.value })}>
                {plans.map((p) => <option key={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Students"><input type="number" min="0" value={editItem.students} onChange={(e) => setEditItem({ ...editItem, students: e.target.value })} /></Field>
            <Field label="Valid Until"><input value={editItem.expiry} onChange={(e) => setEditItem({ ...editItem, expiry: e.target.value })} /></Field>
            <Field label="Status">
              <select value={editItem.status} onChange={(e) => setEditItem({ ...editItem, status: e.target.value })}>
                <option>Active</option><option>Trial</option><option>Expired</option>
              </select>
            </Field>
            <div className="row"><button type="submit" className="btn">Update</button><button type="button" className="btn ghost" onClick={() => setEditItem(null)}>Cancel</button></div>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function Plans() {
  const { plans, schools, actions } = useSuper();
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useToast();

  const savePlan = (e) => {
    e.preventDefault();
    if (!editing.name.trim()) return setToast('Plan name is required');
    actions.updatePlan(editing.id, {
      name: editing.name.trim(),
      price: Math.max(0, Number(editing.price) || 0),
      studentLimit: Math.max(1, Number(editing.studentLimit) || 100),
      features: editing.featuresText.split('\n').map((x) => x.trim()).filter(Boolean),
    });
    setEditing(null);
    setToast('Subscription plan updated');
  };

  return (
    <>
      <PageHead title="Plans & Pricing" subtitle="Configure SaaS subscription tiers and student limits" />
      <div className="grid g3">
        {plans.map((p) => {
          const count = schools.filter((s) => s.plan === p.name).length;
          return (
            <Card key={p.id}>
              <div className="row">
                <h3 className="grow">{p.name}</h3>
                <span className="badge">{count} schools</span>
              </div>
              <div className="stat">
                <div className="v red">{formatCurrency(p.price)}<small> /month</small></div>
              </div>
              <p className="muted">Up to {p.studentLimit.toLocaleString('en-IN')} students</p>
              <ul style={{ paddingLeft: 18, lineHeight: 1.9 }}>
                {p.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => setEditing({ ...p, featuresText: p.features.join('\n') })}
              >
                Edit Plan
              </button>
            </Card>
          );
        })}
      </div>
      {editing && (
        <Modal title={`Edit ${editing.name} Plan`} onClose={() => setEditing(null)}>
          <form onSubmit={savePlan}>
            <Field label="Plan Name"><input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Monthly Price (₹)"><input type="number" min="0" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} /></Field>
            <Field label="Student Limit"><input type="number" min="1" value={editing.studentLimit} onChange={(e) => setEditing({ ...editing, studentLimit: e.target.value })} /></Field>
            <Field label="Included Features (one per line)">
              <textarea rows={5} value={editing.featuresText} onChange={(e) => setEditing({ ...editing, featuresText: e.target.value })} />
            </Field>
            <div className="row"><button type="submit" className="btn">Save Changes</button><button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button></div>
          </form>
        </Modal>
      )}
      {toast}
    </>
  );
}

export function Payments() {
  const { payments, schools, plans, actions } = useSuper();
  const [status, setStatus] = useState('All');
  const [open, setOpen] = useState(false);
  const [inv, setInv] = useState({ school: schools[0]?.name || '', plan: plans[0]?.name || 'Standard', amount: plans[0]?.price || 4999, status: 'Paid' });
  const [receipt, setReceipt] = useState(null);
  const [toast, setToast] = useToast();

  const filtered = payments.filter((p) => status === 'All' || p.status === status);
  const totalPaid = payments.filter((p) => p.status === 'Paid').reduce((a, p) => a + p.amount, 0);
  const totalOverdue = payments.filter((p) => p.status !== 'Paid').reduce((a, p) => a + p.amount, 0);

  const createInvoice = (e) => {
    e.preventDefault();
    if (!inv.school) return;
    actions.addInvoice(inv);
    setOpen(false);
    setToast('Invoice created');
  };

  return (
    <>
      <PageHead title="Subscription Payments" subtitle="Manage tenant invoices and billing status">
        <select className="fit" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="All">All Invoices</option>
          <option value="Paid">Paid</option>
          <option value="Overdue">Overdue</option>
        </select>
        <button
          type="button"
          className="btn ghost sm"
          onClick={() => {
            downloadCsv(
              'subscription-payments.csv',
              ['Invoice', 'School', 'Plan', 'Amount', 'Date', 'Status'],
              filtered.map((r) => [r.id, r.school, r.plan, r.amount, r.date, r.status])
            );
            setToast('Payments CSV downloaded');
          }}
        >
          Export CSV
        </button>
        <button type="button" className="btn" onClick={() => setOpen(true)}>+ Create Invoice</button>
      </PageHead>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Stat label="Total Invoices" value={payments.length} />
        <Stat label="Collected" value={formatCurrency(totalPaid)} />
        <Stat label="Overdue Amount" value={formatCurrency(totalOverdue)} red />
      </div>
      <Card>
        <Table
          cols={[
            { label: 'Invoice', key: 'id' },
            { label: 'School', render: (r) => <b>{r.school}</b> },
            { label: 'Plan', key: 'plan' },
            { label: 'Amount', render: (r) => formatCurrency(r.amount), numeric: true },
            { label: 'Date', key: 'date' },
            { label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
            {
              label: 'Action',
              render: (r) =>
                r.status === 'Paid' ? (
                  <button type="button" className="btn ghost sm" onClick={() => setReceipt(r)}>View Invoice</button>
                ) : (
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => {
                      actions.markInvoicePaid(r.id);
                      setToast(`${r.id} marked as Paid`);
                    }}
                  >
                    Mark Paid
                  </button>
                ),
            },
          ]}
          rows={filtered}
        />
      </Card>
      {open && (
        <Modal title="Create Subscription Invoice" onClose={() => setOpen(false)}>
          <form onSubmit={createInvoice}>
            <Field label="School">
              <select value={inv.school} onChange={(e) => setInv({ ...inv, school: e.target.value })}>
                {schools.map((s) => <option key={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Plan">
              <select
                value={inv.plan}
                onChange={(e) => {
                  const p = plans.find((x) => x.name === e.target.value);
                  setInv({ ...inv, plan: e.target.value, amount: p?.price || inv.amount });
                }}
              >
                {plans.map((p) => <option key={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Amount (₹)"><input type="number" min="0" value={inv.amount} onChange={(e) => setInv({ ...inv, amount: e.target.value })} /></Field>
            <Field label="Status">
              <select value={inv.status} onChange={(e) => setInv({ ...inv, status: e.target.value })}>
                <option>Paid</option><option>Overdue</option>
              </select>
            </Field>
            <div className="row"><button type="submit" className="btn">Create Invoice</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
          </form>
        </Modal>
      )}
      {receipt && (
        <Modal title={`Invoice · ${receipt.id}`} onClose={() => setReceipt(null)}>
          <p><b>Edunoxis SaaS Billing</b><br /><small>Issued on {receipt.date}</small></p>
          <div className="list-item"><small className="grow">School</small><b>{receipt.school}</b></div>
          <div className="list-item"><small className="grow">Plan</small><b>{receipt.plan}</b></div>
          <div className="list-item"><small className="grow">Amount</small><b>{formatCurrency(receipt.amount)}</b></div>
          <div className="list-item"><small className="grow">Status</small><Badge>{receipt.status}</Badge></div>
          <div className="row no-print" style={{ marginTop: 14 }}>
            <button type="button" className="btn" onClick={() => window.print()}>Print / Save PDF</button>
            <button type="button" className="btn ghost" onClick={() => setReceipt(null)}>Close</button>
          </div>
        </Modal>
      )}
      {toast}
    </>
  );
}
