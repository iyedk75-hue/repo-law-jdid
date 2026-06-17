import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLocale } from '@/contexts/LocaleContext';
import FlashBanner from '@/components/ui/FlashBanner';
import Navigation, { Topbar } from '@/components/Navigation';
import ExamNotificationPopup from '@/components/ui/ExamNotificationPopup';
import DrivingSessionPopup from '@/components/ui/DrivingSessionPopup';
import ExamFollowupPopup from '@/components/ui/ExamFollowupPopup';
import NotificationReminderPopup from '@/components/ui/NotificationReminderPopup';
import ChatWidget from '@/components/chatbot/ChatWidget';
import WhatsAppFab from '@/components/ui/WhatsAppFab';

export default function AppLayout({ header, flash, children, headerClassName = '' }) {
  const { user, isAdmin, isSchoolAdmin, isSuperAdmin, isCandidate } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showNotifPopup, setShowNotifPopup] = useState(false);
  useLocale();

  useEffect(() => {
    const theme = isSuperAdmin ? 'theme-super-admin' : isAdmin ? 'theme-admin' : 'theme-candidate';
    document.body.classList.add(theme);
    return () => document.body.classList.remove(theme);
  }, [isAdmin, isSuperAdmin]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
      window.scrollTo({ top: 0 });
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  return (
    <div className="page-shell">
      <Navigation mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className={user ? 'page-main' : ''}>
        {user && <Topbar onToggleMobile={() => setMobileOpen(v => !v)} onNotificationClick={() => setShowNotifPopup(true)} />}

        <div className="page-content">
          {header && (
            <header className={`page-header page-header-compact ${headerClassName}`.trim()}>
              <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
                {header}
              </div>
            </header>
          )}

          {flash?.status && <FlashBanner type="success" message={flash.status} />}
          {flash?.error && <FlashBanner type="danger" message={flash.error} />}

          <main>{children}</main>
        </div>
      </div>

      {isCandidate && <ExamNotificationPopup forceOpen={showNotifPopup} onForceClose={() => setShowNotifPopup(false)} />}
      {isCandidate && <DrivingSessionPopup />}
      {isSchoolAdmin && <ExamFollowupPopup />}
      {isSchoolAdmin && <NotificationReminderPopup />}
      {isCandidate && <WhatsAppFab />}
      {user && <ChatWidget />}
    </div>
  );
}
