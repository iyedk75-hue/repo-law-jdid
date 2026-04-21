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
    sm: 'sm:max-w-sm', md: 'sm:max-w-md', lg: 'sm:max-w-lg',
    xl: 'sm:max-w-xl', '2xl': 'sm:max-w-2xl',
  }[maxWidth] || 'sm:max-w-2xl';

  return (
    <div className="fixed inset-0 overflow-y-auto px-4 py-6 sm:px-0 z-50">
      <div className="fixed inset-0 transform transition-all" onClick={onClose}>
        <div className="absolute inset-0 bg-gray-500 opacity-75" />
      </div>
      <div className={`mb-6 bg-white rounded-lg overflow-hidden shadow-xl transform transition-all sm:w-full ${widthClass} sm:mx-auto`}>
        {children}
      </div>
    </div>
  );
}
