import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useAuth } from './store/authStore';
import { refreshAccessToken } from './lib/api';
import { FullPageSpinner } from './components/ui';
import Landing from './pages/Landing';
import Join from './pages/Join';

// Host pages are lazy loaded so the participant bundle stays small on phones.
const Login = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Login })));
const Register = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Register })));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Builder = lazy(() => import('./pages/Builder'));
const Presenter = lazy(() => import('./pages/Presenter'));
const Summary = lazy(() => import('./pages/Summary'));
const Play = lazy(() => import('./pages/Play'));

function RequireAuth({ children }) {
  const status = useAuth((s) => s.status);
  const location = useLocation();
  if (status === 'loading') return <FullPageSpinner />;
  if (status !== 'authed') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function GuestOnly({ children }) {
  const status = useAuth((s) => s.status);
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'authed') return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  // Restore the host session from the refresh cookie on first load.
  useEffect(() => {
    refreshAccessToken().catch(() => {});
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <Suspense fallback={<FullPageSpinner />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/join" element={<Join />} />
          <Route path="/join/:code" element={<Join />} />
          <Route path="/play/:code" element={<Play />} />
          <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
          <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
          <Route path="/sessions/:id/edit" element={<RequireAuth><Builder /></RequireAuth>} />
          <Route path="/sessions/:id/present" element={<RequireAuth><Presenter /></RequireAuth>} />
          <Route path="/sessions/:id/summary" element={<RequireAuth><Summary /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </MotionConfig>
  );
}

function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <p className="font-data text-7xl font-extrabold text-primary">404</p>
        <p className="mt-2 text-lg text-slate-600">This page wandered off.</p>
        <a href="/" className="btn btn-primary mt-6">Go home</a>
      </div>
    </div>
  );
}
