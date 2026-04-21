import { useState, useEffect } from 'react';

export default function FlashBanner({ type = 'success', message }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(timer);
  }, [message]);

  if (!message || !visible) return null;
  const cls = type === 'success' ? 'flash-banner-success' : 'flash-banner-danger';
  return <div className={`flash-banner ${cls}`}>{message}</div>;
}
