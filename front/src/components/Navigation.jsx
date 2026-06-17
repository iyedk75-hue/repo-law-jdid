import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import MassarLogo from '@/components/ui/MassarLogo';
import LocaleSwitcher from '@/components/ui/LocaleSwitcher';
import api from '@/lib/api';

/* ── SVG icon helpers ─────────────────────────────────────────── */

const icons = {
  dashboard: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5L12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5H16.5A1.5 1.5 0 0 1 15 19.5V15a1.5 1.5 0 0 0-1.5-1.5h-3A1.5 1.5 0 0 0 9 15v4.5A1.5 1.5 0 0 1 7.5 21H4.5A1.5 1.5 0 0 1 3 19.5z" />
    </svg>
  ),
  questions: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 18h.01" /><path d="M9.09 9a3 3 0 0 1 5.82 1c0 2-3 2-3 4" /><circle cx="12" cy="12" r="9" />
    </svg>
  ),
  candidates: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 11a4 4 0 1 0-8 0" /><path d="M3 20a7 7 0 0 1 18 0" /><circle cx="12" cy="7" r="4" />
    </svg>
  ),
  exams: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" />
    </svg>
  ),
  planning: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 13l1.6-4.8A2 2 0 0 1 8.5 7h7a2 2 0 0 1 1.9 1.2L19 13" />
      <path d="M4 13h16v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
      <path d="M7.5 15.5h.01" /><path d="M16.5 15.5h.01" />
    </svg>
  ),
  driving: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" />
      <path d="M3.3 10.5C6 9.5 9 9 12 9s6 .5 8.7 1.5" /><path d="M12 14.5V21" /><path d="M9.8 13.8 4.6 18" /><path d="M14.2 13.8 19.4 18" />
    </svg>
  ),
  autoSchools: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21V7l9-4 9 4v14" /><path d="M9 21V11h6v10" />
    </svg>
  ),
  quiz: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 7h10" /><path d="M7 11h10" /><path d="M7 15h6" /><rect x="4" y="3" width="16" height="18" rx="2" />
    </svg>
  ),
  courses: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5h11a3 3 0 0 1 3 3v11" /><path d="M4 5v11a3 3 0 0 0 3 3h11" /><path d="M8 9h6" /><path d="M8 13h6" />
    </svg>
  ),
  history: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  settings: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  profile: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="7" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  ),
  logout: (
    <svg className="sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 12h12" /><path d="M16 8l4 4-4 4" /><path d="M5 21a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2" />
    </svg>
  ),
};

/* ── Helpers ───────────────────────────────────────────────────── */

function SidebarNavLink({ to, icon, label, active, onClick, locked = false, lockedHint }) {
  if (locked) {
    // Visible but dimmed and inert — the phase the candidate is not in.
    return (
      <span className="app-sidebar-link app-sidebar-link-locked" title={lockedHint || label} aria-disabled="true">
        {icon}
        <span className="app-sidebar-link-text">{label}</span>
        <svg className="ms-auto h-3.5 w-3.5 shrink-0 opacity-80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      </span>
    );
  }
  return (
    <Link to={to} className={`app-sidebar-link${active ? ' app-sidebar-link-active' : ''}`} onClick={onClick} title={label}>
      {icon}
      <span className="app-sidebar-link-text">{label}</span>
    </Link>
  );
}

/* ── Topbar (exported) ─────────────────────────────────────────── */

export function Topbar({ onToggleMobile, onNotificationClick }) {
  const { t, i18n } = useTranslation();
  const { user, logout, isCandidate, isSuperAdmin, isSchoolAdmin, adminBasePath } = useAuth();
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('massar-dark') === '1');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState([]);
  const [unread, setUnread] = useState(0);
  const dropdownRef = useRef(null);
  const notifRef = useRef(null);

  const notifEndpoint = isSuperAdmin ? '/super-admin/notifications' : isSchoolAdmin ? '/admin/notifications' : null;
  const loadNotifs = useCallback(async () => {
    if (!notifEndpoint) return;
    try {
      const data = await api.get(notifEndpoint);
      setNotifs(data.notifications?.data || []);
      setUnread(data.unreadCount || 0);
    } catch { /* ignore */ }
  }, [notifEndpoint]);

  useEffect(() => { loadNotifs(); }, [loadNotifs]);
  useEffect(() => { if (notifOpen) loadNotifs(); }, [notifOpen, loadNotifs]);

  // Lets the login reminder popup open the bell dropdown.
  useEffect(() => {
    const open = () => { setNotifOpen(true); loadNotifs(); };
    window.addEventListener('massar:open-admin-notifications', open);
    return () => window.removeEventListener('massar:open-admin-notifications', open);
  }, [loadNotifs]);

  useEffect(() => {
    document.body.classList.toggle('dark-mode', darkMode);
    localStorage.setItem('massar-dark', darkMode ? '1' : '0');
  }, [darkMode]);

  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setDropdownOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const fmtDate = (s) => {
    if (!s) return '';
    const [y, m, d] = String(s).split('-').map(Number);
    if (!(y && m && d)) return s;
    const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';
    return new Date(y, m - 1, d).toLocaleDateString(locale, { day: '2-digit', month: 'long', year: 'numeric' });
  };

  const displayOf = (n) => {
    const base = `ui.admin_notifications.${n.type}`;
    const name = n.meta?.candidate_name || n.meta?.car_name || '';
    const date = fmtDate(n.meta?.exam_date || n.meta?.date || '');
    const km = n.meta?.km ?? '';
    const title = i18n.exists(`${base}.title`) ? t(`${base}.title`) : n.title;
    const message = i18n.exists(`${base}.message`) ? t(`${base}.message`, { name, date, km }) : n.message;
    const candidateId = n.meta?.candidate_id;
    return { title, message, link: candidateId ? `${adminBasePath}/candidates/${candidateId}` : null };
  };

  const handleRowClick = async (n) => {
    if (!n.is_read && isSchoolAdmin) {
      try { await api.patch(`/admin/notifications/${n.id}/read`); } catch { /* ignore */ }
    }
    setNotifOpen(false);
  };

  const handleReadAll = async () => {
    try { await api.post('/admin/notifications/read-all'); } catch { /* ignore */ }
    loadNotifs();
  };

  if (!user) return null;

  return (
    <header className="app-topbar">
      <div className="topbar-left">
        <button className="topbar-icon-btn !bg-blue-600 !text-white hover:!bg-blue-700" onClick={onToggleMobile} aria-label="Menu">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </div>
      <div className="topbar-right">
        <LocaleSwitcher />
        <div className="relative" ref={notifRef}>
          <button
            className="topbar-icon-btn relative"
            title="Notifications"
            onClick={() => isCandidate ? onNotificationClick?.() : setNotifOpen(v => !v)}
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            {!isCandidate && unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </button>
          {!isCandidate && notifOpen && (
            <div className="topbar-notif-dropdown">
              <div className="topbar-notif-header flex items-center justify-between">
                <span className="topbar-notif-title">{t('ui.admin_notifications.title')}</span>
                {isSchoolAdmin && notifs.length > 0 && (
                  <button onClick={handleReadAll} className="text-xs font-semibold text-blue-600 hover:underline">
                    {t('ui.admin_notifications.mark_all_read')}
                  </button>
                )}
              </div>
              {notifs.length === 0 ? (
                <div className="topbar-notif-empty">
                  <svg className="topbar-notif-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  <p className="topbar-notif-empty-text">{t('ui.admin_notifications.empty')}</p>
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto">
                  {notifs.map((n) => {
                    const d = displayOf(n);
                    return (
                      <div key={n.id} className={`border-b border-slate-100 px-3 py-2.5 last:border-0 ${n.is_read ? 'opacity-60' : ''}`}>
                        <p className="text-sm font-semibold text-slate-800">{d.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{d.message}</p>
                        {d.link && (
                          <div className="mt-2">
                            <Link to={d.link} onClick={() => handleRowClick(n)} className="text-xs font-semibold text-blue-600 hover:underline">
                              {t('ui.admin_notifications.view')}
                            </Link>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
        <button className="topbar-icon-btn" onClick={() => setDarkMode(!darkMode)} title="Dark mode">
          {darkMode ? (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="5" /><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
            </svg>
          ) : (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>
        <div className="topbar-user" ref={dropdownRef}>
          <button className="topbar-avatar-btn" onClick={() => setDropdownOpen(!dropdownOpen)}>
            {user.profile_avatar_url
              ? <img src={user.profile_avatar_url} alt={user.name} className="w-full h-full object-cover rounded-full" />
              : user.name?.charAt(0)?.toUpperCase()}
          </button>
          {dropdownOpen && (
            <div className="topbar-dropdown">
              <div className="topbar-dropdown-header">
                <p className="font-semibold text-sm text-slate-900">{user.name}</p>
              </div>
              <Link to="/profile" className="topbar-dropdown-item" onClick={() => setDropdownOpen(false)}>
                {icons.profile}
                <span>{t('ui.nav.profile')}</span>
              </Link>
              <button onClick={async () => { setDropdownOpen(false); await logout(); window.location.replace('/'); }} className="topbar-dropdown-item topbar-dropdown-item-danger">
                {icons.logout}
                <span>{t('ui.nav.logout')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

/* ── Main ──────────────────────────────────────────────────────── */

export default function Navigation({ mobileOpen, onCloseMobile, collapsed }) {
  const { t } = useTranslation();
  const { user, isAdmin, isSuperAdmin, isSchoolAdmin, adminBasePath } = useAuth();
  const location = useLocation();
  const [guestMobileOpen, setGuestMobileOpen] = useState(false);

  // Close drawer on route change
  useEffect(() => {
    onCloseMobile?.();
    setGuestMobileOpen(false);
  }, [location.pathname]);

  const isRoute = (pattern) => location.pathname.startsWith(pattern);
  const closeMobile = () => onCloseMobile?.();

  const canAccessLearning = user && !isAdmin;
  const isConduite = user?.account_type === 'conduite';

  const brandTarget = user
    ? (isAdmin ? `${adminBasePath}/dashboard` : '/dashboard')
    : '/';

  /* ── Authenticated: sidebar (desktop) + mobile drawer ─────── */
  if (user) {
    const navLinks = (
      <>
        {isSuperAdmin ? (
          <>
            <SidebarNavLink to={`${adminBasePath}/dashboard`} icon={icons.dashboard} label={t('ui.nav.dashboard')} active={isRoute(`${adminBasePath}/dashboard`)} onClick={closeMobile} />
            <SidebarNavLink to={`${adminBasePath}/candidates`} icon={icons.candidates} label={t('ui.nav.candidates')} active={isRoute(`${adminBasePath}/candidates`)} onClick={closeMobile} />
            <SidebarNavLink to={`${adminBasePath}/questions`} icon={icons.questions} label={t('ui.nav.questions')} active={isRoute(`${adminBasePath}/questions`)} onClick={closeMobile} />
            <SidebarNavLink to={`${adminBasePath}/courses`} icon={icons.courses} label={t('ui.nav.courses')} active={isRoute(`${adminBasePath}/courses`)} onClick={closeMobile} />
            <SidebarNavLink to={`${adminBasePath}/auto-schools`} icon={icons.autoSchools} label={t('ui.nav.auto_schools')} active={isRoute(`${adminBasePath}/auto-schools`)} onClick={closeMobile} />
            <SidebarNavLink to={`${adminBasePath}/logs`} icon={icons.history} label={t('ui.nav.logs')} active={isRoute(`${adminBasePath}/logs`)} onClick={closeMobile} />
            <SidebarNavLink to={`${adminBasePath}/settings`} icon={icons.settings} label={t('ui.nav.settings')} active={isRoute(`${adminBasePath}/settings`)} onClick={closeMobile} />
          </>
        ) : isSchoolAdmin ? (
          <>
            <SidebarNavLink to={`${adminBasePath}/dashboard`} icon={icons.dashboard} label={t('ui.nav.dashboard')} active={isRoute(`${adminBasePath}/dashboard`)} onClick={closeMobile} />
            <SidebarNavLink to={`${adminBasePath}/candidates`} icon={icons.candidates} label={t('ui.nav.candidates')} active={isRoute(`${adminBasePath}/candidates`)} onClick={closeMobile} />
            <SidebarNavLink to={`${adminBasePath}/exams`} icon={icons.exams} label={t('ui.nav.exams')} active={isRoute(`${adminBasePath}/exams`)} onClick={closeMobile} />
            <SidebarNavLink to={`${adminBasePath}/planning`} icon={icons.planning} label={t('ui.nav.planning')} active={isRoute(`${adminBasePath}/planning`)} onClick={closeMobile} />
          </>
        ) : (
          <>
            <SidebarNavLink to="/dashboard" icon={icons.dashboard} label={t('ui.nav.dashboard')} active={isRoute('/dashboard')} onClick={closeMobile} />
            {canAccessLearning && (
              <>
                {/* Code phase: learning active. Conduite phase: learning dimmed+locked. */}
                <SidebarNavLink to="/quiz" icon={icons.quiz} label={t('ui.nav.quiz')} active={isRoute('/quiz') && !isRoute('/quiz/history')} onClick={closeMobile} locked={isConduite} lockedHint={t('ui.nav.locked_conduite')} />
                <SidebarNavLink to="/courses" icon={icons.courses} label={t('ui.nav.courses')} active={isRoute('/courses')} onClick={closeMobile} locked={isConduite} lockedHint={t('ui.nav.locked_conduite')} />
                <SidebarNavLink to="/quiz/history" icon={icons.history} label={t('ui.nav.quiz_history')} active={isRoute('/quiz/history')} onClick={closeMobile} locked={isConduite} lockedHint={t('ui.nav.locked_conduite')} />
                {/* Driving agenda: locked until the super admin approves the conduite type. */}
                <SidebarNavLink to="/driving" icon={icons.driving} label={t('ui.nav.driving')} active={isRoute('/driving')} onClick={closeMobile} locked={!isConduite} lockedHint={t('ui.nav.locked_code')} />
              </>
            )}
          </>
        )}
      </>
    );

    return (
      <>
        {/* Backdrop */}
        {mobileOpen && <div className="drawer-backdrop" onClick={closeMobile} />}

        {/* Drawer (same on mobile + desktop) */}
        <div className={`drawer-panel ${mobileOpen ? 'drawer-panel-open' : 'drawer-panel-closed'}`}>
          <div className="drawer-header">
            <Link to={brandTarget} className="inline-flex items-center" onClick={closeMobile}>
              <MassarLogo variant="white" size="sm" />
            </Link>
            <button onClick={closeMobile} className="drawer-close-btn" aria-label="Close">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div className="drawer-links" ref={(el) => { if (el && mobileOpen) el.scrollTop = 0; }}>
            {navLinks}
          </div>
        </div>
      </>
    );
  }

  /* ── Guest: top navbar ─────────────────────────────────────── */
  return (
    <nav className="guest-nav">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: Logo + brand */}
        <Link to="/" className="flex items-center">
          <MassarLogo size="sm" />
        </Link>

        {/* Center: desktop links */}
        <div className="hidden items-center gap-1 md:flex">
          <Link to="/" className={`guest-nav-link${location.pathname === '/' ? ' guest-nav-link-active' : ''}`}>
            {t('ui.nav.home')}
          </Link>
        </div>

        {/* Right: actions */}
        <div className="flex items-center gap-2">
          <LocaleSwitcher />
          <Link to="/login" className="hidden rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 md:inline-flex">{t('ui.nav.login')}</Link>
          <Link to="/admin/login" className="hidden rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 md:inline-flex">{t('ui.nav.admin_entry')}</Link>

          {/* Mobile hamburger */}
          <button onClick={() => setGuestMobileOpen(!guestMobileOpen)} className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 md:hidden" aria-label="Menu">
            <svg className="h-5 w-5" stroke="currentColor" fill="none" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {guestMobileOpen ? <path d="M6 18L18 6M6 6l12 12" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      {guestMobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3 md:hidden">
          <div className="space-y-1">
            <Link to="/" className="guest-nav-mobile-link" onClick={() => setGuestMobileOpen(false)}>{t('ui.nav.home')}</Link>
            <Link to="/login" className="guest-nav-mobile-link" onClick={() => setGuestMobileOpen(false)}>{t('ui.nav.login')}</Link>
            <Link to="/admin/login" className="guest-nav-mobile-link" onClick={() => setGuestMobileOpen(false)}>{t('ui.nav.admin_entry')}</Link>
          </div>
        </div>
      )}
    </nav>
  );
}
