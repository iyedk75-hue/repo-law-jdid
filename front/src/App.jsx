import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';
import Loader from '@/components/ui/Loader';

// Pages are code-split so heavy, route-specific deps (Recharts on the admin
// dashboard, pdfjs in the course viewer, MUI-heavy forms) don't ship in the
// initial bundle. Each lazy() becomes its own chunk loaded on first navigation.

// Auth pages
const Login = lazy(() => import('@/pages/auth/Login'));
const Register = lazy(() => import('@/pages/auth/Register'));
const ForgotPassword = lazy(() => import('@/pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/auth/ResetPassword'));
const ConfirmPassword = lazy(() => import('@/pages/auth/ConfirmPassword'));

// Admin pages
const AdminDashboard = lazy(() => import('@/pages/admin/Dashboard'));
const CandidatesIndex = lazy(() => import('@/pages/admin/candidates/Index'));
const CandidatesCreate = lazy(() => import('@/pages/admin/candidates/Create'));
const CandidatesEdit = lazy(() => import('@/pages/admin/candidates/Edit'));
const CandidatesShow = lazy(() => import('@/pages/admin/candidates/Show'));
const ExamsIndex = lazy(() => import('@/pages/admin/exams/Index'));
const ExamsCreate = lazy(() => import('@/pages/admin/exams/Create'));
const ExamsEdit = lazy(() => import('@/pages/admin/exams/Edit'));
const PlanningIndex = lazy(() => import('@/pages/admin/planning/Index'));
const QuestionsIndex = lazy(() => import('@/pages/admin/questions/Index'));
const QuestionsCreate = lazy(() => import('@/pages/admin/questions/Create'));
const QuestionsEdit = lazy(() => import('@/pages/admin/questions/Edit'));
const AutoSchoolsIndex = lazy(() => import('@/pages/admin/autoSchools/Index'));
const AutoSchoolsCreate = lazy(() => import('@/pages/admin/autoSchools/Create'));
const AutoSchoolsEdit = lazy(() => import('@/pages/admin/autoSchools/Edit'));
const AdminCoursesIndex = lazy(() => import('@/pages/admin/courses/Index'));
const AdminCoursesCreate = lazy(() => import('@/pages/admin/courses/Create'));
const AdminCoursesEdit = lazy(() => import('@/pages/admin/courses/Edit'));
const LogsIndex = lazy(() => import('@/pages/admin/logs/Index'));
const AdminSettings = lazy(() => import('@/pages/admin/Settings'));

// Candidate pages
const CandidateDashboard = lazy(() => import('@/pages/candidate/Dashboard'));
const Quiz = lazy(() => import('@/pages/candidate/Quiz'));
const QuizHistory = lazy(() => import('@/pages/candidate/QuizHistory'));
const CoursesIndex = lazy(() => import('@/pages/candidate/courses/Index'));
const CoursesShow = lazy(() => import('@/pages/candidate/courses/Show'));
const Driving = lazy(() => import('@/pages/candidate/Driving'));

// Shared pages
const Profile = lazy(() => import('@/pages/Profile'));
const Landing = lazy(() => import('@/pages/marketing/Landing'));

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

/* Phase gates — learning is code-phase only; the driving agenda is conduite-only.
   Used inside RequireCandidate, so the user is already resolved. */
function RequireCodePhase({ children }) {
  const { user } = useAuth();
  if (user?.account_type === 'conduite') return <Navigate to="/dashboard" replace />;
  return children;
}

function RequireConduite({ children }) {
  const { user } = useAuth();
  if (user?.account_type !== 'conduite') return <Navigate to="/dashboard" replace />;
  return children;
}

function CandidateQuizLock({ children }) {
  const { isAuthenticated, isCandidate, authReady } = useAuth();
  const location = useLocation();
  const [quizLockState, setQuizLockState] = useState({ path: '', hasActiveQuiz: false });
  const currentPath = location.pathname;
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

  if (!authReady) return <Loader showOrbit={false} />;
  if (!isAuthenticated || !isCandidate || location.pathname === '/quiz') return children;
  if (quizLockState.path !== currentPath) return <Loader showOrbit={false} />;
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
  }, [location.pathname]);

  return null;
}

export default function App() {
  return (
    <PageTransition>
    <RouteScrollReset />
    <Suspense fallback={<Loader />}>
    <Routes>
      {/* Public — always the landing page, even when a session exists. */}
      <Route path="/" element={<Landing />} />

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
      <Route path="/quiz" element={<RequireCandidate><RequireCodePhase><CandidateQuizLock><Quiz /></CandidateQuizLock></RequireCodePhase></RequireCandidate>} />
      <Route path="/quiz/history" element={<RequireCandidate><RequireCodePhase><CandidateQuizLock><QuizHistory /></CandidateQuizLock></RequireCodePhase></RequireCandidate>} />
      <Route path="/courses" element={<RequireCandidate><RequireCodePhase><CandidateQuizLock><CoursesIndex /></CandidateQuizLock></RequireCodePhase></RequireCandidate>} />
      <Route path="/courses/:id" element={<RequireCandidate><RequireCodePhase><CandidateQuizLock><CoursesShow /></CandidateQuizLock></RequireCodePhase></RequireCandidate>} />
      <Route path="/driving" element={<RequireCandidate><RequireConduite><Driving /></RequireConduite></RequireCandidate>} />

      {/* School Admin */}
      <Route path="/admin/dashboard" element={<RequireSchoolAdmin><AdminDashboard /></RequireSchoolAdmin>} />
      <Route path="/admin/candidates" element={<RequireSchoolAdmin><CandidatesIndex /></RequireSchoolAdmin>} />
      <Route path="/admin/candidates/create" element={<RequireSchoolAdmin><CandidatesCreate /></RequireSchoolAdmin>} />
      <Route path="/admin/candidates/:id/edit" element={<RequireSchoolAdmin><CandidatesEdit /></RequireSchoolAdmin>} />
      <Route path="/admin/candidates/:id" element={<RequireSchoolAdmin><CandidatesShow /></RequireSchoolAdmin>} />
      <Route path="/admin/exams" element={<RequireSchoolAdmin><ExamsIndex /></RequireSchoolAdmin>} />
      <Route path="/admin/exams/create" element={<RequireSchoolAdmin><ExamsCreate /></RequireSchoolAdmin>} />
      <Route path="/admin/exams/:id/edit" element={<RequireSchoolAdmin><ExamsEdit /></RequireSchoolAdmin>} />
      <Route path="/admin/planning" element={<RequireSchoolAdmin><PlanningIndex /></RequireSchoolAdmin>} />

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
    </Suspense>
    </PageTransition>
  );
}
