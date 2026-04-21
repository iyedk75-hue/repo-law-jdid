import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useRef, useEffect, useCallback } from 'react';
import {
  Car,
  BookOpen,
  Clock,
  Award,
  CheckCircle2,
  Star,
  ChevronLeft,
  ChevronRight,
  Users,
  UserCheck
} from 'lucide-react';
import { useLocale } from '@/contexts/LocaleContext';
import MassarLogo from '@/components/ui/MassarLogo';

function useReveal() {
  const ref = useRef(null);
  const setup = useCallback((el) => {
    ref.current = el;
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let lastY = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const currentY = entry.boundingClientRect.y;
        const scrollingDown = currentY < lastY;
        lastY = currentY;
        el.classList.remove('from-top', 'from-bottom');
        if (entry.isIntersecting) {
          el.classList.add('visible', scrollingDown ? 'from-bottom' : 'from-top');
        } else {
          el.classList.remove('visible');
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return setup;
}

export default function Landing() {
  const { locale, switchLocale } = useLocale();
  const { t } = useTranslation();
  const Arrow = locale === 'ar' ? ChevronLeft : ChevronRight;
  const statsRef = useReveal();
  const servicesRef = useReveal();
  const ctaRef = useReveal();
  const heroRef = useReveal();
  const fabRef = useReveal();

  return (
    <div dir={locale === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-background relative overflow-hidden font-body text-on-surface">
      {/* TopAppBar */}
      <header className="w-full top-0 sticky z-50 bg-white/80 backdrop-blur-xl border-b border-surface-variant/50 transition-all duration-300 ease-in-out">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 sm:px-6 lg:px-8 py-3 md:py-4">
          <Link to="/">
            <MassarLogo />
          </Link>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center bg-surface-container-low rounded-full p-1 border border-outline-variant/20">
              <button
                onClick={() => switchLocale('ar')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${locale === 'ar' ? 'bg-primary text-white shadow-sm' : 'text-on-surface-variant hover:text-primary'}`}
              >
                عربي
              </button>
              <button
                onClick={() => switchLocale('fr')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${locale === 'fr' ? 'bg-primary text-white shadow-sm' : 'text-on-surface-variant hover:text-primary'}`}
              >
                FR
              </button>
            </div>
            <Link to="/login" className="inline-flex items-center justify-center rounded-full bg-primary text-white px-5 py-2 text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all">
              {t('ui.landing.login')}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-col gap-12 md:gap-20 pb-24 md:pb-16">
        {/* Hero Section */}
        <section className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4 md:mt-8 w-full">
          <div className="w-full h-[400px] md:h-[500px] lg:h-[600px] relative overflow-hidden rounded-[2rem] md:rounded-[3rem] shadow-2xl shadow-primary/10">
            <div className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-l from-primary/95 via-primary/70 to-transparent z-10"></div>
            <img
              className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-1000"
              alt="Modern driving school"
              src="https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?q=80&w=2000&auto=format&fit=crop"
            />
            <div ref={heroRef} className="landing-reveal absolute bottom-0 md:bottom-auto md:top-1/2 md:-translate-y-1/2 right-0 px-6 md:px-16 lg:px-24 pb-12 md:pb-0 z-20 text-white w-full md:w-2/3 lg:w-1/2">
              <div className="inline-flex items-center gap-1.5 bg-white/20 backdrop-blur-md px-3 md:px-4 py-1.5 md:py-2 rounded-full text-xs md:text-sm font-bold mb-4 md:mb-6 border border-white/30 shimmer">
                <Star className="w-3.5 h-3.5 md:w-4 md:h-4 text-secondary-fixed-dim" fill="currentColor" />
                <span>{t('ui.landing.hero_badge')}</span>
              </div>
              <h1 className="font-headline text-4xl md:text-5xl lg:text-6xl font-black mb-4 md:mb-6 leading-[1.2] drop-shadow-lg">
                {t('ui.landing.hero_title_1')}<br /><span className="text-secondary-fixed-dim">{t('ui.landing.hero_title_2')}</span>
              </h1>
              <p className="text-white/90 text-sm md:text-base lg:text-lg leading-relaxed max-w-[320px] md:max-w-md font-medium">
                {t('ui.landing.hero_desc')}
              </p>
            </div>
          </div>

          {/* Floating Action Bar */}
          <div ref={fabRef} className="landing-reveal-scale px-4 md:px-12 -mt-8 md:-mt-12 relative z-30 max-w-4xl mx-auto">
            <div className="glass-card rounded-2xl md:rounded-3xl p-3 md:p-4 shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-white flex flex-col sm:flex-row justify-between items-center bg-white/90 gap-3 sm:gap-4">
              <Link to="/login" className="w-full sm:w-auto flex-1 bg-gradient-to-r from-secondary to-[#ff8c3a] text-white rounded-xl py-3.5 md:py-4 px-6 font-bold text-sm md:text-base shadow-lg shadow-secondary/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2 hover:shadow-secondary/40">
                {t('ui.landing.start_journey')}
                <Arrow className="w-4 h-4 md:w-5 md:h-5" />
              </Link>
              <button className="w-full sm:w-auto flex-1 text-primary font-bold py-3.5 md:py-4 px-6 rounded-xl hover:bg-primary/5 transition-all text-sm md:text-base flex items-center justify-center gap-2">
                {t('ui.landing.discover_programs')}
              </button>
            </div>
          </div>
        </section>

        {/* Stats Bento Grid */}
        <section ref={statsRef} className="landing-reveal max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            <div className="bg-gradient-to-br from-primary to-primary-container p-5 md:p-8 rounded-2xl md:rounded-3xl text-white flex flex-col justify-between relative overflow-hidden shadow-lg shadow-primary/10 group">
              <div className="absolute -right-4 -top-4 w-24 h-24 md:w-32 md:h-32 bg-white/10 rounded-full group-hover:scale-110 transition-transform duration-500"></div>
              <CheckCircle2 className="w-8 h-8 md:w-10 md:h-10 text-primary-fixed-dim mb-4 md:mb-6 relative z-10" />
              <div className="relative z-10">
                <div className="text-3xl md:text-4xl lg:text-5xl font-black font-headline mb-1">98%</div>
                <div className="text-xs md:text-sm font-medium text-primary-fixed-dim">{t('ui.landing.success_rate')}</div>
              </div>
            </div>

            <div className="bg-surface-container-low p-5 md:p-8 rounded-2xl md:rounded-3xl flex flex-col justify-between border border-outline-variant/20 shadow-sm hover:shadow-md transition-shadow group">
              <Award className="w-8 h-8 md:w-10 md:h-10 text-secondary mb-4 md:mb-6 group-hover:scale-110 transition-transform" />
              <div>
                <div className="text-3xl md:text-4xl lg:text-5xl font-black font-headline text-primary mb-1">15+</div>
                <div className="text-xs md:text-sm font-medium text-on-surface-variant">{t('ui.landing.years_experience')}</div>
              </div>
            </div>

            <div className="bg-surface-container-low p-5 md:p-8 rounded-2xl md:rounded-3xl flex flex-col justify-between border border-outline-variant/20 shadow-sm hover:shadow-md transition-shadow group">
              <Users className="w-8 h-8 md:w-10 md:h-10 text-tertiary mb-4 md:mb-6 group-hover:scale-110 transition-transform" />
              <div>
                <div className="text-3xl md:text-4xl lg:text-5xl font-black font-headline text-primary mb-1">5000+</div>
                <div className="text-xs md:text-sm font-medium text-on-surface-variant">{t('ui.landing.successful_students')}</div>
              </div>
            </div>

            <div className="bg-surface-container-low p-5 md:p-8 rounded-2xl md:rounded-3xl flex flex-col justify-between border border-outline-variant/20 shadow-sm hover:shadow-md transition-shadow group">
              <UserCheck className="w-8 h-8 md:w-10 md:h-10 text-secondary-container mb-4 md:mb-6 group-hover:scale-110 transition-transform" />
              <div>
                <div className="text-3xl md:text-4xl lg:text-5xl font-black font-headline text-primary mb-1">24</div>
                <div className="text-xs md:text-sm font-medium text-on-surface-variant">{t('ui.landing.certified_instructors')}</div>
              </div>
            </div>
          </div>
        </section>

        {/* Services Section */}
        <section ref={servicesRef} className="landing-reveal max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex flex-col gap-6 md:gap-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-2xl md:text-3xl font-black text-primary">{t('ui.landing.services_title')}</h2>
              <div className="h-1.5 w-12 md:w-16 bg-secondary mt-2 md:mt-3 rounded-full"></div>
            </div>
            <button className="text-sm md:text-base font-bold text-secondary flex items-center gap-1 hover:gap-2 transition-all">
              {t('ui.landing.view_all')} <Arrow className="w-4 h-4 md:w-5 md:h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
            {/* Service Card 1 */}
            <div className="bg-white p-6 md:p-8 rounded-2xl md:rounded-3xl border border-outline-variant/20 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-primary/30 transition-all duration-300 flex flex-col gap-4 items-start group cursor-pointer">
              <div className="w-14 h-14 md:w-16 md:h-16 shrink-0 rounded-2xl bg-primary/5 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-colors duration-300">
                <Car className="w-7 h-7 md:w-8 md:h-8" />
              </div>
              <div>
                <h3 className="font-bold text-lg md:text-xl text-primary mb-2 group-hover:text-secondary transition-colors">{t('ui.landing.service1_title')}</h3>
                <p className="text-on-surface-variant text-sm leading-relaxed font-medium">{t('ui.landing.service1_desc')}</p>
              </div>
            </div>

            {/* Service Card 2 */}
            <div className="bg-white p-6 md:p-8 rounded-2xl md:rounded-3xl border border-outline-variant/20 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-primary/30 transition-all duration-300 flex flex-col gap-4 items-start group cursor-pointer">
              <div className="w-14 h-14 md:w-16 md:h-16 shrink-0 rounded-2xl bg-tertiary/5 flex items-center justify-center text-tertiary group-hover:bg-tertiary group-hover:text-white transition-colors duration-300">
                <BookOpen className="w-7 h-7 md:w-8 md:h-8" />
              </div>
              <div>
                <h3 className="font-bold text-lg md:text-xl text-primary mb-2 group-hover:text-secondary transition-colors">{t('ui.landing.service2_title')}</h3>
                <p className="text-on-surface-variant text-sm leading-relaxed font-medium">{t('ui.landing.service2_desc')}</p>
              </div>
            </div>

            {/* Service Card 3 */}
            <div className="bg-white p-6 md:p-8 rounded-2xl md:rounded-3xl border border-outline-variant/20 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-primary/30 transition-all duration-300 flex flex-col gap-4 items-start group cursor-pointer">
              <div className="w-14 h-14 md:w-16 md:h-16 shrink-0 rounded-2xl bg-secondary/5 flex items-center justify-center text-secondary group-hover:bg-secondary group-hover:text-white transition-colors duration-300">
                <Clock className="w-7 h-7 md:w-8 md:h-8" />
              </div>
              <div>
                <h3 className="font-bold text-lg md:text-xl text-primary mb-2 group-hover:text-secondary transition-colors">{t('ui.landing.service3_title')}</h3>
                <p className="text-on-surface-variant text-sm leading-relaxed font-medium">{t('ui.landing.service3_desc')}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full mb-8 md:mb-16">
            {/* Final CTA Section */}
            <div ref={ctaRef} className="landing-reveal-scale max-w-2xl mx-auto bg-surface-container-low rounded-3xl p-8 md:p-12 flex flex-col items-center justify-center text-center border border-outline-variant/20 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-primary via-secondary to-primary"></div>
              <div className="relative w-16 h-16 md:w-20 md:h-20 mb-6">
                <div className="absolute inset-0 bg-secondary/20 rounded-full pulse-ring"></div>
                <div className="relative w-full h-full bg-white rounded-full flex items-center justify-center shadow-md text-secondary">
                  <Star className="w-8 h-8 md:w-10 md:h-10" fill="currentColor" />
                </div>
              </div>
              <h2 className="font-headline text-2xl md:text-3xl font-black text-primary mb-4">{t('ui.landing.ready_title')}</h2>
              <p className="text-on-surface-variant text-sm md:text-base font-medium mb-8 md:mb-10 max-w-[280px] md:max-w-sm">
                {t('ui.landing.ready_desc')}
              </p>
              <div className="w-full max-w-sm flex flex-col sm:flex-row gap-3 md:gap-4">
                <Link to="/login" className="flex-1 bg-primary text-white py-4 rounded-xl font-bold shadow-lg shadow-primary/20 active:scale-[0.98] transition-all text-sm md:text-base hover:bg-primary/90 flex items-center justify-center">
                  {t('ui.landing.subscribe_now')}
                </Link>
                <a href="https://wa.me/21699000000" target="_blank" rel="noreferrer" className="flex-1 bg-white border-2 border-primary/10 text-primary py-4 rounded-xl font-bold hover:bg-primary/5 active:scale-[0.98] transition-all text-sm md:text-base flex items-center justify-center">
                  {t('ui.landing.contact_us')}
                </a>
              </div>
            </div>
        </section>
      </main>


    </div>
  );
}
