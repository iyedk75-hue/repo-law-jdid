import { Car } from 'lucide-react';

/**
 * Massar brand logo.
 * @param {'default'|'white'|'compact'} variant
 *   - default: colored icon + colored text (for landing, guest nav)
 *   - white: white icon + white text (for sidebar/drawer, guest brand panel)
 *   - compact: icon only, no text
 * @param {'sm'|'md'} size
 */
export default function MassarLogo({ variant = 'default', size = 'md' }) {
  const isWhite = variant === 'white';
  const isCompact = variant === 'compact';
  const isSm = size === 'sm';

  const iconBox = isSm ? 'w-9 h-9' : 'w-10 h-10 md:w-12 md:h-12';
  const iconSize = isSm ? 'w-5 h-5' : 'w-6 h-6 md:w-7 md:h-7';
  const dotSize = isSm ? 'w-3.5 h-3.5' : 'w-4 h-4 md:w-5 md:h-5';
  const dotInner = isSm ? 'w-1.5 h-1.5' : 'w-1.5 h-1.5 md:w-2 md:h-2';

  const boxBg = isWhite
    ? 'bg-white/15'
    : 'bg-gradient-to-br from-primary to-primary-container shadow-lg shadow-primary/30';

  const textColor = isWhite ? 'text-white' : 'text-primary';
  const subColor = isWhite ? 'text-white/70' : 'text-secondary';

  return (
    <div className="flex items-center gap-3">
      <div className={`relative ${iconBox} ${boxBg} rounded-2xl flex items-center justify-center transform rotate-3 transition-transform hover:rotate-0`}>
        <Car className={`text-white ${iconSize}`} strokeWidth={2.5} />
        <div className={`absolute -bottom-1.5 -right-1.5 ${dotSize} ${isWhite ? 'bg-white/60' : 'bg-secondary'} rounded-full border-2 border-white flex items-center justify-center shadow-sm`}>
          <div className={`${dotInner} bg-white rounded-full`}></div>
        </div>
      </div>
      {!isCompact && (
        <div className="flex flex-col">
          <span className={`${isSm ? 'text-lg' : 'text-xl md:text-2xl'} font-black ${textColor} font-headline leading-none tracking-tight`}>مسار</span>
          <span className={`${isSm ? 'text-[8px]' : 'text-[9px] md:text-[10px]'} font-bold ${subColor} tracking-widest uppercase mt-0.5`}>Driving School</span>
        </div>
      )}
    </div>
  );
}
