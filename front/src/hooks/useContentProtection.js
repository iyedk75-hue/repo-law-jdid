import { useEffect } from 'react';

/**
 * Web deterrents for protected content (courses, exams). Browsers cannot truly
 * block screenshots, so this only raises the bar against casual copying:
 * disables right-click / copy / cut / drag and text selection while mounted.
 * Pair it with <ScreenWatermark /> for traceability.
 *
 * @param {boolean} enabled - toggle (e.g. only during an active exam)
 */
export default function useContentProtection(enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined;
    const prevent = (e) => e.preventDefault();
    const events = ['contextmenu', 'copy', 'cut', 'dragstart'];
    events.forEach((ev) => document.addEventListener(ev, prevent));
    document.body.classList.add('content-protected');
    return () => {
      events.forEach((ev) => document.removeEventListener(ev, prevent));
      document.body.classList.remove('content-protected');
    };
  }, [enabled]);
}
