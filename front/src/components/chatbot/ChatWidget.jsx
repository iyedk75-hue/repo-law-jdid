import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';
import { NODES, ROOTS, searchEntries } from './flow';
import { resolveDest } from './destinations';

export default function ChatWidget() {
  const { t } = useTranslation();
  const { user, adminBasePath } = useAuth();
  const navigate = useNavigate();

  const role = user?.role === 'candidate' ? 'candidate' : user?.role === 'admin' ? 'admin' : null;

  const [open, setOpen] = useState(false);
  const [nodeId, setNodeId] = useState(ROOTS[role] || 'cand_root');
  const [thread, setThread] = useState([]);
  const [pendingDest, setPendingDest] = useState(null);
  const [query, setQuery] = useState('');
  const [whatsapp, setWhatsapp] = useState(null);
  const [fabHidden, setFabHidden] = useState(false);
  const scrollRef = useRef(null);

  // Hide the floating button while scrolling down (so it never covers content
  // like pagination on small screens); reveal it on scroll up or near the top.
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y > lastY && y > 150) setFabHidden(true);
      else if (y < lastY - 4 || y < 80) setFabHidden(false);
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const base = role === 'admin' ? adminBasePath : null;

  // Fetch the school's WhatsApp number once, when first opened.
  useEffect(() => {
    if (!open || whatsapp !== null) return;
    api.get('/support-contact').then((d) => setWhatsapp(d?.whatsapp || '')).catch(() => setWhatsapp(''));
  }, [open]);

  // Greeting on open.
  useEffect(() => {
    if (open && thread.length === 0 && role) {
      setThread([{ from: 'bot', text: t(NODES[ROOTS[role]].promptKey) }]);
      setNodeId(ROOTS[role]);
    }
  }, [open, role]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: 9e9, behavior: 'smooth' }); }, [thread]);

  if (!role) return null; // hide for super-admin / guests

  const reset = () => {
    setNodeId(ROOTS[role]);
    setPendingDest(null);
    setQuery('');
    setThread([{ from: 'bot', text: t(NODES[ROOTS[role]].promptKey) }]);
  };

  const openWhatsApp = () => {
    const digits = (whatsapp || '').replace(/\D/g, '');
    if (digits) window.open(`https://wa.me/${digits}`, '_blank', 'noopener');
  };

  const doNavigate = (dest) => {
    setOpen(false);
    setTimeout(() => { setThread([]); setPendingDest(null); setQuery(''); }, 250);
    navigate(resolveDest(dest, base));
  };

  const handleOption = (opt) => {
    setQuery('');
    setThread((th) => [...th, { from: 'user', text: t(opt.labelKey) }]);
    const a = opt.action;
    if (a.type === 'goto') {
      setNodeId(a.node);
      setPendingDest(null);
      setThread((th) => [...th, { from: 'bot', text: t(NODES[a.node].promptKey) }]);
    } else if (a.type === 'navigate') {
      setPendingDest(a.dest);
      setThread((th) => [...th, { from: 'bot', text: t(a.tipKey || 'ui.chatbot.default_tip') }]);
    } else if (a.type === 'whatsapp') {
      if (whatsapp) { setThread((th) => [...th, { from: 'bot', text: t('ui.chatbot.whatsapp_msg') }]); openWhatsApp(); }
      else setThread((th) => [...th, { from: 'bot', text: t('ui.chatbot.no_whatsapp') }]);
    } else if (a.type === 'restart') {
      reset();
    }
  };

  const results = query.trim() ? searchEntries(query, role, t) : null;
  const options = NODES[nodeId]?.options || [];

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setOpen((v) => !v)}
        className={`fixed bottom-5 right-5 z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl shadow-blue-600/30 transition-all duration-300 hover:bg-blue-700 ${
          fabHidden && !open ? 'pointer-events-none translate-y-24 opacity-0' : 'translate-y-0 opacity-100'
        }`}
        aria-label={t('ui.chatbot.title')}
      >
        {open ? (
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        ) : (
          <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M8 10h.01M12 10h.01M16 10h.01" /></svg>
        )}
      </button>

      {/* Panel */}
      {open && (
        <div className="fixed bottom-24 right-5 z-[60] flex h-[70vh] max-h-[560px] w-[92vw] max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between bg-blue-600 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
              <span className="font-bold">{t('ui.chatbot.title')}</span>
            </div>
            <button onClick={reset} className="rounded-full p-1.5 text-white/90 transition hover:bg-white/15" title={t('ui.chatbot.restart')}>
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
            </button>
          </div>

          {/* Thread */}
          <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto bg-slate-50 p-3">
            {thread.map((m, i) => (
              <div key={i} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.from === 'bot' ? 'self-start rounded-bl-sm bg-white text-slate-700 shadow-sm' : 'ml-auto self-end rounded-br-sm bg-blue-600 text-white'}`} style={{ alignSelf: m.from === 'bot' ? 'flex-start' : 'flex-end' }}>
                {m.text}
              </div>
            ))}
          </div>

          {/* Footer: options / search results + search input */}
          <div className="border-t border-slate-100 bg-white p-3">
            <div className="mb-2 flex max-h-44 flex-wrap gap-2 overflow-y-auto">
              {results ? (
                results.length ? results.map((e, i) => (
                  <button key={i} onClick={() => handleOption(e)} className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 transition hover:bg-blue-100">{t(e.labelKey)}</button>
                )) : <p className="px-1 py-2 text-sm text-slate-400">{t('ui.chatbot.no_results')}</p>
              ) : pendingDest ? (
                <>
                  <button onClick={() => doNavigate(pendingDest)} className="rounded-full bg-blue-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-700">{t('ui.chatbot.open_page')}</button>
                  <button onClick={reset} className="rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50">{t('ui.chatbot.back_to_menu')}</button>
                </>
              ) : (
                options.map((o, i) => (
                  <button key={i} onClick={() => handleOption(o)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50">{t(o.labelKey)}</button>
                ))
              )}
            </div>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('ui.chatbot.search_placeholder')}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>
      )}
    </>
  );
}
