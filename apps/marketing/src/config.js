const isDev = Boolean(import.meta.env?.DEV);
const isE2e = typeof window !== 'undefined' && window.location?.port === '5187';
const originHost = typeof window !== 'undefined' && window.location?.hostname ? window.location.hostname : 'localhost';

// External portal URLs configurable via Vite environment variables for deployment.
export const PORTAL_URLS = {
  schoolAdmin:
    import.meta.env.VITE_SCHOOL_ADMIN_URL ||
    (isE2e ? `http://${originHost}:5184` : isDev ? `http://${originHost}:5174` : ''),
  teacher:
    import.meta.env.VITE_TEACHER_URL ||
    (isE2e ? `http://${originHost}:5186` : isDev ? `http://${originHost}:5176` : ''),
  studentApp:
    import.meta.env.VITE_STUDENT_URL ||
    import.meta.env.VITE_STUDENT_APP_URL ||
    (isE2e ? `http://${originHost}:5183` : isDev ? `http://${originHost}:5173` : ''),
  superAdmin:
    import.meta.env.VITE_SUPER_ADMIN_URL ||
    (isE2e ? `http://${originHost}:5185` : isDev ? `http://${originHost}:5175` : ''),
};
