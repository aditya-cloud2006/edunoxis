import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { payments as seedPayments, plans as seedPlans, schools as seedSchools } from '@school/shared';

const STORAGE_KEY = 'school_erp_super_v1';
const TODAY_LABEL = '25 Nov 2026';

function buildInitialState() {
  return {
    schools: seedSchools,
    plans: seedPlans,
    payments: seedPayments,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    return { ...buildInitialState(), ...JSON.parse(raw) };
  } catch {
    return buildInitialState();
  }
}

const SuperContext = createContext(null);

/**
 * Isolated state store for the Super Admin SaaS Control Plane.
 */
export function SuperProvider({ children }) {
  const [state, setState] = useState(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }, [state]);

  const value = useMemo(() => {
    const actions = {
      resetDemoData: () => setState(buildInitialState()),

      addSchool: (school) =>
        setState((s) => {
          const newSchool = {
            id: Date.now(),
            name: school.name.trim(),
            city: school.city?.trim() || '-',
            plan: school.plan || 'Standard',
            adminEmail: school.admin?.trim() || '',
            students: Math.max(0, Number(school.students) || 0),
            status: school.status || 'Trial',
            expiry: school.expiry || '25 Dec 2026',
          };
          const planObj = s.plans.find((p) => p.name === newSchool.plan);
          const nextPayments = planObj
            ? [
                {
                  id: `INV-${1043 + s.payments.length}`,
                  school: newSchool.name,
                  plan: newSchool.plan,
                  amount: planObj.price,
                  date: TODAY_LABEL,
                  status: newSchool.status === 'Active' ? 'Paid' : 'Overdue',
                },
                ...s.payments,
              ]
            : s.payments;
          return { ...s, schools: [newSchool, ...s.schools], payments: nextPayments };
        }),

      updateSchool: (id, patch) =>
        setState((s) => ({
          ...s,
          schools: s.schools.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),

      toggleSchoolStatus: (id) =>
        setState((s) => ({
          ...s,
          schools: s.schools.map((x) =>
            x.id === id ? { ...x, status: x.status === 'Active' ? 'Expired' : 'Active' } : x
          ),
        })),

      updatePlan: (id, patch) =>
        setState((s) => ({
          ...s,
          plans: s.plans.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),

      markInvoicePaid: (id) =>
        setState((s) => ({
          ...s,
          payments: s.payments.map((p) => (p.id === id ? { ...p, status: 'Paid', date: TODAY_LABEL } : p)),
        })),

      addInvoice: ({ school, plan, amount, status }) =>
        setState((s) => ({
          ...s,
          payments: [
            {
              id: `INV-${1043 + s.payments.length}`,
              school,
              plan,
              amount: Math.max(0, Number(amount) || 0),
              date: TODAY_LABEL,
              status: status || 'Paid',
            },
            ...s.payments,
          ],
        })),
    };

    return { ...state, actions };
  }, [state]);

  return <SuperContext.Provider value={value}>{children}</SuperContext.Provider>;
}

export function useSuper() {
  const ctx = useContext(SuperContext);
  if (!ctx) throw new Error('useSuper must be used inside SuperProvider');
  return ctx;
}
