import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usePortalAuth } from '@school/store';

export function useSuperDashboard() {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['super', 'dashboard'],
    queryFn: () => client.get('/api/v1/super/dashboard'),
  });
}

export function useSuperSchools({ page = 1, q = '', status = '' } = {}) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['super', 'schools', { page, q, status }],
    queryFn: () => client.get('/api/v1/super/schools', { query: { page, limit: 25, q: q || undefined, status: status || undefined } }),
  });
}

export function useSuperPlans() {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['super', 'plans'],
    queryFn: () => client.get('/api/v1/super/plans'),
  });
}

export function useSuperPayments({ page = 1, status = '' } = {}) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['super', 'payments', { page, status }],
    queryFn: () => client.get('/api/v1/super/payments', { query: { page, limit: 25, status: status || undefined } }),
  });
}

export function useSuperLeads({ page = 1 } = {}) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['super', 'leads', { page }],
    queryFn: () => client.get('/api/v1/super/leads', { query: { page, limit: 25 } }),
  });
}

export function useSuperAuditLogs({ page = 1, schoolId = '' } = {}) {
  const { client } = usePortalAuth();
  return useQuery({
    queryKey: ['super', 'audit-logs', { page, schoolId }],
    queryFn: () => client.get('/api/v1/super/audit-logs', { query: { page, limit: 50, schoolId: schoolId || undefined } }),
  });
}

export function useSuperMutations() {
  const { client } = usePortalAuth();
  const qc = useQueryClient();

  const invalidateAll = () => qc.invalidateQueries({ queryKey: ['super'] });

  const createSchool = useMutation({
    mutationFn: (payload) => client.post('/api/v1/super/schools', payload),
    onSuccess: invalidateAll,
  });

  const updateSchool = useMutation({
    mutationFn: ({ id, ...payload }) => client.patch(`/api/v1/super/schools/${id}`, payload),
    onSuccess: invalidateAll,
  });

  const toggleSchoolStatus = useMutation({
    mutationFn: (id) => client.post(`/api/v1/super/schools/${id}/toggle-status`, {}),
    onSuccess: invalidateAll,
  });

  const updatePlan = useMutation({
    mutationFn: ({ id, ...payload }) => client.patch(`/api/v1/super/plans/${id}`, payload),
    onSuccess: invalidateAll,
  });

  const createInvoice = useMutation({
    mutationFn: (payload) => client.post('/api/v1/super/payments', payload),
    onSuccess: invalidateAll,
  });

  const markInvoicePaid = useMutation({
    mutationFn: (id) => client.post(`/api/v1/super/payments/${id}/mark-paid`, {}),
    onSuccess: invalidateAll,
  });

  return {
    createSchool,
    updateSchool,
    toggleSchoolStatus,
    updatePlan,
    createInvoice,
    markInvoicePaid,
  };
}
