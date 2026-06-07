import { useState, useEffect } from 'react';

export default function Modal({ show, onClose, maxWidth = '2xl', children }) {
  const [visible, setVisible] = useState(show);

  useEffect(() => { setVisible(show); }, [show]);

  useEffect(() => {
    if (visible) document.body.classList.add('overflow-y-hidden');
    else document.body.classList.remove('overflow-y-hidden');
    return () => document.body.classList.remove('overflow-y-hidden');
  }, [visible]);

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    if (visible) window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [visible, onClose]);

  if (!visible) return null;

  const widthClass = {
    sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg',
    xl: 'max-w-xl', '2xl': 'max-w-2xl',
  }[maxWidth] || 'max-w-2xl';

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative my-8 w-full ${widthClass} animate-[slideUp_0.3s_ease-out] overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5`}>
        {children}
      </div>
    </div>
  );
}
