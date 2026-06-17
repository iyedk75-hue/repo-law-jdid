import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import roadVideo from '@/assets/road.mp4';
import roadBg from '@/assets/tunis_auto_ecole_bg.png';

gsap.registerPlugin(ScrollTrigger);

/**
 * Cinematic break: a phone-sized video that grows to fullscreen as you scroll,
 * over a parallaxing Tunisian-road background, with the headline revealing at the end.
 * Ported from the standalone "Exemple" prototype and adapted for the bilingual
 * landing (no custom cursor, i18n text, reduced-motion fallback).
 */
export default function ImmersiveVideo() {
  const { t } = useTranslation();
  const containerRef = useRef(null);
  const maskRef = useRef(null);
  const bgRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      // Full scroll-driven experience on larger screens when motion is welcome.
      // On phones the grow-to-fullscreen metaphor over-zooms the video (steps get
      // cropped), so it is disabled there and CSS shows a contained video card.
      mm.add('(min-width: 769px) and (prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: containerRef.current,
            start: 'top top',
            end: '+=150%',
            scrub: 1,
            pin: true,
            invalidateOnRefresh: true,
          },
        });
        tl.to(bgRef.current, { yPercent: 15, ease: 'none' }, 0);
        tl.to(maskRef.current, { width: '100vw', height: '100vh', borderRadius: 0, ease: 'power2.inOut' }, 0);
        tl.from('.iv-reveal', { y: 100, opacity: 0, duration: 1, stagger: 0.15, ease: 'power3.out' }, '-=0.2');
      });

      // Reduced motion (desktop): show the video full-bleed immediately, no pin/scrub.
      mm.add('(min-width: 769px) and (prefers-reduced-motion: reduce)', () => {
        gsap.set(maskRef.current, { width: '100vw', height: '100vh', borderRadius: 0 });
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={containerRef} className="iv-section" aria-label={t('ui.landing.immersive_title')}>
      <div className="iv-sticky">
        <div className="iv-bg" aria-hidden="true">
          <img ref={bgRef} src={roadBg} alt="" className="iv-bg-img" />
          <div className="iv-bg-overlay" />
        </div>

        <div className="iv-mask" ref={maskRef}>
          <video autoPlay loop muted playsInline preload="metadata" className="iv-video">
            <source src={roadVideo} type="video/mp4" />
          </video>
          <div className="iv-video-overlay" />
        </div>

        <div className="iv-content">
          <div className="iv-overflow"><h2 className="iv-title iv-reveal">{t('ui.landing.immersive_title')}</h2></div>
          <div className="iv-overflow"><p className="iv-subtitle iv-reveal">{t('ui.landing.immersive_sub')}</p></div>
        </div>
      </div>
    </section>
  );
}
