const isDev = Boolean(import.meta.env?.DEV);

// External portal URLs configurable via Vite environment variables for deployment.
export const PORTAL_URLS = {
  schoolAdmin: import.meta.env.VITE_SCHOOL_ADMIN_URL || (isDev ? 'http://localhost:5174' : ''),
  teacher: import.meta.env.VITE_TEACHER_URL || (isDev ? 'http://localhost:5176' : ''),
  studentApp:
    import.meta.env.VITE_STUDENT_URL ||
    import.meta.env.VITE_STUDENT_APP_URL ||
    (isDev ? 'http://localhost:5173' : ''),
  superAdmin: import.meta.env.VITE_SUPER_ADMIN_URL || (isDev ? 'http://localhost:5175' : ''),
};
