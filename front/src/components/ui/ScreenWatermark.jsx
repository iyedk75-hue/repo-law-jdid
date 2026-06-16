import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';

const escapeXml = (s) => String(s).replace(/[&<>'"]/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;' }[c]
));

/**
 * Tiled, diagonal watermark stamping the signed-in user's identity + a live
 * timestamp across the page. Browsers cannot block screenshots, so this makes
 * any leaked capture clearly traceable to that candidate at that moment.
 * pointer-events:none — purely visual, never blocks interaction.
 */
export default function ScreenWatermark() {
  const { user } = useAuth();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const lines = useMemo(() => {
    if (!user) return null;
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    return {
      l1: [user.name, user.phone].filter(Boolean).join('  ·  '),
      l2: [user.email, stamp].filter(Boolean).join('  ·  '),
    };
  }, [user, now]);

  if (!user || !lines) return null;

  // Horizontal text tile; the wrapper is rotated so the pattern runs diagonally
  // without per-tile clipping.
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='150'>` +
    `<g fill='rgba(60,56,52,0.17)' font-family='Tajawal, sans-serif' font-weight='700'>` +
    `<text x='10' y='62' font-size='15'>${escapeXml(lines.l1)}</text>` +
    `<text x='10' y='86' font-size='12.5'>${escapeXml(lines.l2)}</text>` +
    `</g></svg>`;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: '-60%',
        left: '-60%',
        width: '220%',
        height: '220%',
        zIndex: 9990,
        pointerEvents: 'none',
        transform: 'rotate(-22deg)',
        backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
        backgroundRepeat: 'repeat',
      }}
    />
  );
}
