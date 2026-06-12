import { useState, useEffect } from 'react';

/** Floating button that scrolls to the bottom (chevron down), then back to the
 *  top (chevron up) once the page is scrolled. Fixed to the bottom-end corner. */
export default function ScrollToggleButton() {
  const [scrolledDown, setScrolledDown] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolledDown(window.scrollY > 200);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleToggle = () => {
    window.scrollTo({ top: scrolledDown ? 0 : document.body.scrollHeight, behavior: 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={scrolledDown ? 'Scroll to top' : 'Scroll to bottom'}
      style={{
        // Stacked above the chat FAB (bottom-5) and the WhatsApp FAB (bottom-22),
        // so the three don't overlap. Right-aligned in both LTR and RTL.
        position: 'fixed',
        bottom: '9.5rem',
        right: '1.25rem',
        zIndex: 55,
        width: '3rem',
        height: '3rem',
        borderRadius: '50%',
        background: '#1c1917',
        color: '#fff',
        border: 'none',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 4px 14px rgba(0,0,0,0.35)',
        transition: 'transform 0.25s ease, background 0.2s ease',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = '#292524')}
      onMouseLeave={(e) => (e.currentTarget.style.background = '#1c1917')}
    >
      <svg
        style={{
          width: '1.25rem',
          height: '1.25rem',
          transition: 'transform 0.35s cubic-bezier(0.4,0,0.2,1)',
          transform: scrolledDown ? 'rotate(0deg)' : 'rotate(180deg)',
        }}
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
        strokeLinecap="round" strokeLinejoin="round"
      >
        <path d="M18 15l-6-6-6 6" />
      </svg>
    </button>
  );
}
