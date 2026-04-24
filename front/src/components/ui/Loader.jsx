import { Car } from 'lucide-react';

/**
 * Branded full-screen loader with animated Massar logo.
 * Used for auth bootstrap and route transitions.
 *
 * @param {'screen'|'inline'} variant
 *   - screen: full-screen centered (auth bootstrap, page transitions)
 *   - inline: fits inside its parent container
 * @param {string} message - optional loading text
 * @param {boolean} showOrbit - whether to show the orbit ring around the car logo
 */
export default function Loader({ variant = 'screen', message, showOrbit = true }) {
  const isScreen = variant === 'screen';

  return (
    <div className={`flex flex-col items-center justify-center gap-6 ${isScreen ? 'fixed inset-0 z-[9999] bg-surface/95 backdrop-blur-sm' : 'py-16'}`}>
      {/* Animated logo */}
      <div className="loader-logo-wrap">
        <div className="relative w-16 h-16 bg-gradient-to-br from-primary to-primary-container rounded-2xl flex items-center justify-center transform rotate-3 shadow-xl shadow-primary/20">
          <Car className="w-8 h-8 text-white loader-icon" strokeWidth={2.5} />
          <div className="absolute -bottom-1.5 -right-1.5 w-5 h-5 bg-secondary rounded-full border-2 border-white flex items-center justify-center shadow-sm">
            <div className="w-2 h-2 bg-white rounded-full"></div>
          </div>
        </div>
        {showOrbit && (
          <div className="loader-orbit">
            <div className="loader-orbit-dot"></div>
          </div>
        )}
      </div>

      {/* Progress dots */}
      <div className="flex items-center gap-1.5">
        <div className="loader-dot w-2 h-2 rounded-full bg-primary" style={{ animationDelay: '0ms' }}></div>
        <div className="loader-dot w-2 h-2 rounded-full bg-primary" style={{ animationDelay: '150ms' }}></div>
        <div className="loader-dot w-2 h-2 rounded-full bg-primary" style={{ animationDelay: '300ms' }}></div>
      </div>

      {/* Optional message */}
      {message && (
        <p className="text-sm font-medium text-on-surface-variant animate-pulse">{message}</p>
      )}
    </div>
  );
}
