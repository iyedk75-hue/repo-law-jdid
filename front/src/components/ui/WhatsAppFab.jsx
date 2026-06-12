import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';

/**
 * Floating WhatsApp button for candidates — opens a chat with the candidate's
 * own auto-school. Sits just above the chatbot FAB (which is fixed bottom-5).
 * Renders nothing until the school's number is known (and only if it exists).
 */
export default function WhatsAppFab() {
  const { t } = useTranslation();
  const [whatsapp, setWhatsapp] = useState(null);

  useEffect(() => {
    let active = true;
    api.get('/support-contact')
      .then((d) => { if (active) setWhatsapp(d?.whatsapp || ''); })
      .catch(() => { if (active) setWhatsapp(''); });
    return () => { active = false; };
  }, []);

  const digits = (whatsapp || '').replace(/\D/g, '');
  if (!digits) return null;

  const label = t('ui.candidate_dashboard.whatsapp_school');

  return (
    <a
      href={`https://wa.me/${digits}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="massar-wa-fab group fixed right-5 bottom-[5.5rem] z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-[#25D366]/40 transition hover:bg-[#1fbf5b]"
    >
      {/* attention dot */}
      <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-red-500" />
      <span className="absolute inline-flex h-14 w-14 rounded-full bg-[#25D366] opacity-60 transition group-hover:animate-ping" />
      <svg className="relative h-8 w-8" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
        <path d="M16 3C9.4 3 4 8.4 4 15c0 2.1.5 4.1 1.6 5.9L4 29l8.3-1.6c1.7.9 3.6 1.4 5.7 1.4 6.6 0 12-5.4 12-12S22.6 3 16 3zm0 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7.7.7-3.6-.2-.4c-1-1.6-1.5-3.4-1.5-5.3 0-5.4 4.4-9.8 9.8-9.8s9.8 4.4 9.8 9.8-4.1 9.2-9.5 9.2zm5.4-7.2c-.3-.1-1.8-.9-2-.9-.3-.1-.5-.1-.7.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5 4.5.7.3 1.2.5 1.7.6.7.2 1.3.2 1.8.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.2-.6-.4z" />
      </svg>
    </a>
  );
}
