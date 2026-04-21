import { useEffect, useLayoutEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';
import Loader from '@/components/ui/Loader';

// Auth pages
import Login from '@/pages/auth/Login';
import Register from '@/pages/auth/Register';
import ForgotPassword from '@/pages/auth/ForgotPassword';
import ResetPassword from '@/pages/auth/ResetPassword';
import ConfirmPassword from '@/pages/auth/ConfirmPassword';

// Admin pages
import AdminDashboard from '@/pages/admin/Dashboard';
import CandidatesIndex from '@/pages/admin/candidates/Index';
import CandidatesCreate from '@/pages/admin/candidates/Create';
import CandidatesEdit from '@/pages/admin/candidates/Edit';
import CandidatesShow from '@/pages/admin/candidates/Show';
import ExamsIndex from '@/pages/admin/exams/Index';
import ExamsCreate from '@/pages/admin/exams/Create';
import ExamsEdit from '@/pages/admin/exams/Edit';
import QuestionsIndex from '@/pages/admin/questions/Index';
import QuestionsCreate from '@/pages/admin/questions/Create';
import QuestionsEdit from '@/pages/admin/questions/Edit';
import AutoSchoolsIndex from '@/pages/admin/autoSchools/Index';
import AutoSchoolsCreate from '@/pages/admin/autoSchools/Create';
import AutoSchoolsEdit from '@/pages/admin/autoSchools/Edit';
import AdminCoursesIndex from '@/pages/admin/courses/Index';
import AdminCoursesCreate from '@/pages/admin/courses/Create';
import AdminCoursesEdit from '@/pages/admin/courses/Edit';
import LogsIndex from '@/pages/admin/logs/Index';
import AdminSettings from '@/pages/admin/Settings';

// Candidate pages
import CandidateDashboard from '@/pages/candidate/Dashboard';
import Quiz from '@/pages/candidate/Quiz';
import QuizHistory from '@/pages/candidate/QuizHistory';
import CoursesIndex from '@/pages/candidate/courses/Index';
import CoursesShow from '@/pages/candidate/courses/Show';

// Shared pages
import Profile from '@/pages/Profile';
import Landing from '@/pages/marketing/Landing';

function RequireAuth({ children }) {
  const { isAuthenticated, authReady } = useAuth();
  if (!authReady) return <Loader />;
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function RequireAdmin({ children }) {
  // Now unused, we split into SchoolAdmin and SuperAdmin
  const { isAuthenticated, isAdmin, authReady } = useAuth();
  if (!authReady) return <Loader />;
  if (!isAuthenticated) return <Navigate to="/admin/login" replace />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;
  return children;
}

function RequireSchoolAdmin({ children }) {
  const { isAuthenticated, isSchoolAdmin, isSuperAdmin, authReady } = useAuth();
  if (!authReady) return <Loader />;
  if (!isAuthenticated) return <Navigate to="/admin/login" replace />;
  if (isSuperAdmin) return <Navigate to="/super-admin/dashboard" replace />;
  if (!isSchoolAdmin) return <Navigate to="/dashboard" replace />;
  return children;
}

function RequireSuperAdmin({ children }) {
  const { isAuthenticated, isSuperAdmin, isSchoolAdmin, authReady } = useAuth();
  if (!authReady) return <Loader />;
  if (!isAuthenticated) return <Navigate to="/super-admin/login" replace />;
  if (isSchoolAdmin) return <Navigate to="/super-admin/login" replace />;
  if (!isSuperAdmin) return <Navigate to="/dashboard" replace />;
  return children;
}

function RequireCandidate({ children }) {
  const { isAuthenticated, isCandidate, isSuperAdmin, isSchoolAdmin, authReady } = useAuth();
  if (!authReady) return <Loader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isCandidate) {
    if (isSuperAdmin) return <Navigate to="/super-admin/dashboard" replace />;
    if (isSchoolAdmin) return <Navigate to="/admin/dashboard" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function CandidateQuizLock({ children }) {
  const { isAuthenticated, isCandidate, authReady } = useAuth();
  const location = useLocation();
  const [quizLockState, setQuizLockState] = useState({ path: '', hasActiveQuiz: false });
  const currentPath = `${location.pathname}${location.search}`;
  const shouldCheck = authReady && isAuthenticated && isCandidate && location.pathname !== '/quiz';

  useEffect(() => {
    let cancelled = false;

    if (!shouldCheck) return () => { cancelled = true; };

    api.get('/candidate/quiz')
      .then((data) => {
        if (cancelled) return;
        setQuizLockState({
          path: currentPath,
          hasActiveQuiz: Boolean(data?.session && data?.question),
        });
      })
      .catch(() => {
        if (cancelled) return;
        setQuizLockState({
          path: currentPath,
          hasActiveQuiz: false,
        });
      });

    return () => { cancelled = true; };
  }, [currentPath, shouldCheck]);

  if (!authReady) return <Loader />;
  if (!isAuthenticated || !isCandidate || location.pathname === '/quiz') return children;
  if (quizLockState.path !== currentPath) return <Loader />;
  if (quizLockState.hasActiveQuiz) return <Navigate to="/quiz" replace />;
  return children;
}

function GuestOnly({ children }) {
  const { isAuthenticated, isCandidate, authReady } = useAuth();
  if (!authReady) return <Loader />;
  if (isAuthenticated && isCandidate) return <Navigate to="/dashboard" replace />;
  return children;
}

function GuestAdminLogin({ children }) {
  const { isAuthenticated, isSchoolAdmin, authReady } = useAuth();
  if (!authReady) return <Loader />;
  if (isAuthenticated && isSchoolAdmin) return <Navigate to="/admin/dashboard" replace />;
  return children;
}

function GuestSuperAdminLogin({ children }) {
  const { isAuthenticated, isSuperAdmin, authReady } = useAuth();
  if (!authReady) return <Loader />;
  if (isAuthenticated && isSuperAdmin) return <Navigate to="/super-admin/dashboard" replace />;
  return children;
}

function RedirectHome({ children }) {
  const { isAuthenticated, isSuperAdmin, isSchoolAdmin, authReady } = useAuth();
  if (!authReady) return <Loader />;
  if (!isAuthenticated) return children;
  if (isSuperAdmin) return <Navigate to="/super-admin/dashboard" replace />;
  if (isSchoolAdmin) return <Navigate to="/admin/dashboard" replace />;
  return <Navigate to="/dashboard" replace />;
}

/** Wrapper that triggers a page-enter animation on route change */
function PageTransition({ children }) {
  const location = useLocation();
  return <div key={location.pathname} className="page-enter">{children}</div>;
}

function RouteScrollReset() {
  const location = useLocation();

  useEffect(() => {
    if (!('scrollRestoration' in window.history)) return undefined;

    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';

    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  useLayoutEffect(() => {
    const resetScroll = () => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };

    resetScroll();

    const frameId = window.requestAnimationFrame(resetScroll);
    const timeoutId = window.setTimeout(resetScroll, 120);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
    };
  }, [location.pathname, location.search]);

  return null;
}

export default function App() {
  return (
    <PageTransition>
    <RouteScrollReset />
    <Routes>
      {/* Public */}
      <Route path="/" element={<RedirectHome><Landing /></RedirectHome>} />

      {/* Guest auth */}
      <Route path="/login" element={<GuestOnly><Login isAdminLogin={false} /></GuestOnly>} />
      <Route path="/admin/login" element={<GuestAdminLogin><Login isAdminLogin={true} /></GuestAdminLogin>} />
      <Route path="/super-admin/login" element={<GuestSuperAdminLogin><Login isAdminLogin={true} isSuperAdminLogin={true} /></GuestSuperAdminLogin>} />
      <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
      <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
      <Route path="/reset-password/:token" element={<GuestOnly><ResetPassword /></GuestOnly>} />

      {/* Auth common */}
      <Route path="/confirm-password" element={<RequireAuth><ConfirmPassword /></RequireAuth>} />
      <Route path="/profile" element={<RequireAuth><CandidateQuizLock><Profile /></CandidateQuizLock></RequireAuth>} />

      {/* Candidate */}
      <Route path="/dashboard" element={<RequireCandidate><CandidateQuizLock><CandidateDashboard /></CandidateQuizLock></RequireCandidate>} />
      <Route path="/quiz" element={<RequireCandidate><CandidateQuizLock><Quiz /></CandidateQuizLock></RequireCandidate>} />
      <Route path="/quiz/history" element={<RequireCandidate><CandidateQuizLock><QuizHistory /></CandidateQuizLock></RequireCandidate>} />
      <Route path="/courses" element={<RequireCandidate><CandidateQuizLock><CoursesIndex /></CandidateQuizLock></RequireCandidate>} />
      <Route path="/courses/:id" element={<RequireCandidate><CandidateQuizLock><CoursesShow /></CandidateQuizLock></RequireCandidate>} />

      {/* School Admin */}
      <Route path="/admin/dashboard" element={<RequireSchoolAdmin><AdminDashboard /></RequireSchoolAdmin>} />
      <Route path="/admin/candidates" element={<RequireSchoolAdmin><CandidatesIndex /></RequireSchoolAdmin>} />
      <Route path="/admin/candidates/create" element={<RequireSchoolAdmin><CandidatesCreate /></RequireSchoolAdmin>} />
      <Route path="/admin/candidates/:id/edit" element={<RequireSchoolAdmin><CandidatesEdit /></RequireSchoolAdmin>} />
      <Route path="/admin/candidates/:id" element={<RequireSchoolAdmin><CandidatesShow /></RequireSchoolAdmin>} />
      <Route path="/admin/exams" element={<RequireSchoolAdmin><ExamsIndex /></RequireSchoolAdmin>} />
      <Route path="/admin/exams/create" element={<RequireSchoolAdmin><ExamsCreate /></RequireSchoolAdmin>} />
      <Route path="/admin/exams/:id/edit" element={<RequireSchoolAdmin><ExamsEdit /></RequireSchoolAdmin>} />

      {/* Super Admin */}
      <Route path="/super-admin/dashboard" element={<RequireSuperAdmin><AdminDashboard /></RequireSuperAdmin>} />
      <Route path="/super-admin/candidates" element={<RequireSuperAdmin><CandidatesIndex /></RequireSuperAdmin>} />
      <Route path="/super-admin/candidates/create" element={<RequireSuperAdmin><CandidatesCreate /></RequireSuperAdmin>} />
      <Route path="/super-admin/candidates/:id/edit" element={<RequireSuperAdmin><CandidatesEdit /></RequireSuperAdmin>} />
      <Route path="/super-admin/candidates/:id" element={<RequireSuperAdmin><CandidatesShow /></RequireSuperAdmin>} />

      {/* Super Admin Exclusive */}
      <Route path="/super-admin/questions" element={<RequireSuperAdmin><QuestionsIndex /></RequireSuperAdmin>} />
      <Route path="/super-admin/questions/create" element={<RequireSuperAdmin><QuestionsCreate /></RequireSuperAdmin>} />
      <Route path="/super-admin/questions/:id/edit" element={<RequireSuperAdmin><QuestionsEdit /></RequireSuperAdmin>} />
      <Route path="/super-admin/courses" element={<RequireSuperAdmin><AdminCoursesIndex /></RequireSuperAdmin>} />
      <Route path="/super-admin/courses/create" element={<RequireSuperAdmin><AdminCoursesCreate /></RequireSuperAdmin>} />
      <Route path="/super-admin/courses/:id/edit" element={<RequireSuperAdmin><AdminCoursesEdit /></RequireSuperAdmin>} />
      <Route path="/super-admin/auto-schools" element={<RequireSuperAdmin><AutoSchoolsIndex /></RequireSuperAdmin>} />
      <Route path="/super-admin/auto-schools/create" element={<RequireSuperAdmin><AutoSchoolsCreate /></RequireSuperAdmin>} />
      <Route path="/super-admin/auto-schools/:id/edit" element={<RequireSuperAdmin><AutoSchoolsEdit /></RequireSuperAdmin>} />
      <Route path="/super-admin/logs" element={<RequireSuperAdmin><LogsIndex /></RequireSuperAdmin>} />
      <Route path="/super-admin/settings" element={<RequireSuperAdmin><AdminSettings /></RequireSuperAdmin>} />

      {/* Redirect old /admin paths if super admin */ }
      { /* Wait we might need a catch-all for super-admin if they hit something invalid ? */}

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </PageTransition>
  );
}
