// External portal URLs configurable via Vite environment variables for production deployment.
export const PORTAL_URLS = {
  schoolAdmin: import.meta.env.VITE_SCHOOL_ADMIN_URL || 'http://localhost:5174',
  teacher: import.meta.env.VITE_TEACHER_URL || 'http://localhost:5176',
  studentApp: import.meta.env.VITE_STUDENT_APP_URL || 'http://localhost:5173',
};
