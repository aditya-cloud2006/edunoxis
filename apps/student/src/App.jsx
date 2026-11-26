import { ErpProvider } from '@school/store';
import { ErrorBoundary } from '@school/ui';
import StudentPortal from './StudentPortal.jsx';

export default function App() {
  return (
    <ErrorBoundary>
      <ErpProvider>
        <StudentPortal />
      </ErpProvider>
    </ErrorBoundary>
  );
}
