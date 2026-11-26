import { Link, Route, Routes } from 'react-router-dom';
import { ErpProvider } from '@school/store';
import { Card, ErrorBoundary } from '@school/ui';
import {
  TAttendance, TClassDetail, TClasses, TDashboard, TDiary, THomework, TLeave, TMarks, TNotices,
  TeacherShell, TTimetable,
} from './TeacherPortal.jsx';

function NotFound() {
  return (
    <div className="landing">
      <Card style={{ maxWidth: 420, textAlign: 'left' }}>
        <h2>Page Not Found</h2>
        <p className="muted">The requested route does not exist in the Teacher Portal.</p>
        <Link className="btn" to="/">Return to Dashboard</Link>
      </Card>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ErpProvider>
        <Routes>
          <Route path="/" element={<TeacherShell />}>
            <Route index element={<TDashboard />} />
            <Route path="classes" element={<TClasses />} />
            <Route path="class/:cls" element={<TClassDetail />} />
            <Route path="attendance" element={<TAttendance />} />
            <Route path="homework" element={<THomework />} />
            <Route path="marks" element={<TMarks />} />
            <Route path="diary" element={<TDiary />} />
            <Route path="leave" element={<TLeave />} />
            <Route path="timetable" element={<TTimetable />} />
            <Route path="notices" element={<TNotices />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </ErpProvider>
    </ErrorBoundary>
  );
}
