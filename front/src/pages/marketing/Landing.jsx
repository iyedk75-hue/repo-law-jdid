import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useLocale } from '@/contexts/LocaleContext';
import MassarLogo from '@/components/ui/MassarLogo';
import './landing.css';

gsap.registerPlugin(ScrollTrigger);

/* Stacked-card scroll animation for the reviews (ported from the sohub Services flow).
   Desktop only: pins the wrapper and slides each card up over the previous one. */
function useReviewsStack(sectionRef, wrapperRef, cardsRef) {
  useEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      // Runs on every viewport (desktop + phone) so the cards stack on scroll everywhere.
      mm.add('(min-width: 1px)', () => {
        const cards = cardsRef.current.filter(Boolean);
        const wrapper = wrapperRef.current;
        if (!wrapper || cards.length === 0) return;

        cards.forEach((card, i) => {
          gsap.set(card, { zIndex: i, clipPath: 'inset(0 0 0 0)' });
          if (i > 0) gsap.set(card, { yPercent: 120, autoAlpha: 0 });
        });

        cards.forEach((card, i) => {
          if (i === 0) return;
          const prev = cards[i - 1];
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: wrapper,
              start: () => `top+=${(i - 1) * window.innerHeight * 0.8} top`,
              end: () => `top+=${i * window.innerHeight * 0.8} top`,
              scrub: 0.5,
              invalidateOnRefresh: true,
              onEnter: () => gsap.set(card, { autoAlpha: 1 }),
              onLeaveBack: () => gsap.set(card, { autoAlpha: 0 }),
            },
          });
          tl.to(card, { yPercent: 0, ease: 'none', duration: 1 }, 0);
          tl.to(prev, { clipPath: 'inset(0 0 18% 0)', ease: 'none', duration: 1 }, 0);
        });

        ScrollTrigger.create({
          trigger: wrapper,
          start: 'top top',
          end: () => `+=${(cards.length - 1) * window.innerHeight * 0.8}`,
          pin: true,
          pinSpacing: true,
          invalidateOnRefresh: true,
        });
      });
    }, sectionRef);
    return () => ctx.revert();
  }, [sectionRef, wrapperRef, cardsRef]);
}

/* Reveal-on-scroll + hide-nav-on-scroll-down, scoped to the landing wrapper. */
function useLandingMotion(rootRef, navRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    // Reveal
    let io;
    if ('IntersectionObserver' in window) {
      root.classList.add('js-reveal');
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add('in');
              io.unobserve(e.target);
            }
          });
        },
        { threshold: 0.15 }
      );
      root.querySelectorAll('.reveal').forEach((el) => io.observe(el));
      // Safety: if nothing fired (hidden tab etc.), show everything.
      const fallback = setTimeout(() => {
        if (root.querySelectorAll('.reveal.in').length === 0) root.classList.remove('js-reveal');
      }, 1400);

      // Nav hide on scroll down
      let lastY = window.scrollY;
      const onScroll = () => {
        const nav = navRef.current;
        if (!nav) return;
        const y = window.scrollY;
        if (y > lastY && y > 140) nav.classList.add('nav-hidden');
        else nav.classList.remove('nav-hidden');
        lastY = y;
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      return () => {
        clearTimeout(fallback);
        io.disconnect();
        window.removeEventListener('scroll', onScroll);
      };
    }
  }, [rootRef, navRef]);
}

export default function Landing() {
  const { t } = useTranslation();
  const { locale, switchLocale } = useLocale();
  const isRtl = locale === 'ar';
  const rootRef = useRef(null);
  const navRef = useRef(null);
  const trackRef = useRef(null);
  const reviewsSecRef = useRef(null);
  const reviewsWrapRef = useRef(null);
  const reviewCardsRef = useRef([]);
  const [menuOpen, setMenuOpen] = useState(false);
  useLandingMotion(rootRef, navRef);
  useReviewsStack(reviewsSecRef, reviewsWrapRef, reviewCardsRef);

  const scrollShots = (dir) => {
    const track = trackRef.current;
    if (!track) return;
    // In RTL, positive visual "next" means scrolling toward negative left.
    const amount = 300 * dir * (isRtl ? -1 : 1);
    track.scrollBy({ left: amount, behavior: 'smooth' });
  };

  const Logo = (
    <Link to="/" className="nav-logo inline-flex items-center" aria-label={t('ui.landing.brand')}>
      <MassarLogo />
    </Link>
  );

  return (
    <div ref={rootRef} className="massar-landing" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* ============ NAV ============ */}
      <header ref={navRef} className="nav">
        <div className="wrap nav-inner">
          {Logo}
          <nav className="nav-links">
            <a href="#app">{t('ui.landing.nav_app')}</a>
            <a href="#how">{t('ui.landing.nav_how')}</a>
            <a href="#reviews">{t('ui.landing.nav_reviews')}</a>
            <a href="#faq">{t('ui.landing.nav_faq')}</a>
          </nav>
          <div className="nav-cta">
            <div className="lang-switch">
              <button type="button" className={isRtl ? 'on' : ''} onClick={() => switchLocale('ar')}>عربي</button>
              <button type="button" className={!isRtl ? 'on' : ''} onClick={() => switchLocale('fr')}>FR</button>
            </div>
            <Link className="login" to="/login">{t('ui.landing.login')}</Link>
            <Link className="btn btn-primary" to="/login">{t('ui.landing.start_now')}</Link>
            <button
              type="button"
              className="nav-menu-pill"
              aria-label={menuOpen ? t('ui.landing.close') : t('ui.landing.menu')}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span className="nav-menu-label">{menuOpen ? t('ui.landing.close') : t('ui.landing.menu')}</span>
              <span className="nav-menu-dots" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
              </span>
            </button>
          </div>
        </div>

        {/* Mobile dropdown card */}
        <nav className={`nav-mobile ${menuOpen ? 'open' : ''}`}>
          <a href="#app" onClick={() => setMenuOpen(false)}>{t('ui.landing.nav_app')}</a>
          <a href="#how" onClick={() => setMenuOpen(false)}>{t('ui.landing.nav_how')}</a>
          <a href="#reviews" onClick={() => setMenuOpen(false)}>{t('ui.landing.nav_reviews')}</a>
          <a href="#faq" onClick={() => setMenuOpen(false)}>{t('ui.landing.nav_faq')}</a>
          <Link to="/login" onClick={() => setMenuOpen(false)}>{t('ui.landing.login')}</Link>
          <div className="nav-mobile-foot">
            <div className="lang-switch">
              <button type="button" className={isRtl ? 'on' : ''} onClick={() => switchLocale('ar')}>عربي</button>
              <button type="button" className={!isRtl ? 'on' : ''} onClick={() => switchLocale('fr')}>FR</button>
            </div>
            <Link className="nav-mobile-cta" to="/login" onClick={() => setMenuOpen(false)}>{t('ui.landing.start_now')}</Link>
          </div>
        </nav>
      </header>

      {/* ============ HERO ============ */}
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <span className="eyebrow"><span className="dot" /> {t('ui.landing.hero_eyebrow')}</span>
            <h1>
              {t('ui.landing.hero_title_a')} <span className="hl"><em>{t('ui.landing.hero_title_hl')}</em></span>
            </h1>
            <p className="hero-sub">{t('ui.landing.hero_sub')}</p>
            <div className="hero-ctas">
              <Link className="btn btn-primary btn-lg" to="/login">{t('ui.landing.hero_cta_primary')}</Link>
              <a className="btn btn-ghost" href="#app">{t('ui.landing.hero_cta_secondary')}</a>
            </div>
            <div className="trust">
              <div className="avatars">
                <span style={{ background: '#E8472B' }}>س</span>
                <span style={{ background: '#2457F5' }}>أ</span>
                <span style={{ background: '#1F8A5B' }}>م</span>
                <span style={{ background: '#7A3FBF' }}>ر</span>
              </div>
              <div>
                <div className="stars">★★★★★</div>
                <div>{t('ui.landing.hero_trust')}</div>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-blob" />
            <div className="phone" aria-label={t('ui.landing.app_preview')}>
              <div className="p-screen">
                <div className="p-status"><span>9:41</span><span>●●● ⌁ ▮</span></div>
                <div className="p-body">
                  <div>
                    <div className="p-h">{t('ui.landing.phone_hello')} 👋</div>
                    <div className="p-sub">{t('ui.landing.phone_hello_sub')}</div>
                  </div>
                  <div className="p-card">
                    <div className="p-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                      <b style={{ fontSize: 12 }}>{t('ui.landing.phone_progress')}</b>
                      <span className="p-pill" style={{ background: 'var(--chip)' }}>٪86</span>
                    </div>
                    <div className="p-bar"><i style={{ width: '86%' }} /></div>
                  </div>
                  <div className="p-img"><span className="sign">50</span></div>
                  <div className="p-card p-row">
                    <span className="p-ico">📚</span>
                    <div style={{ flex: 1 }}>
                      <b style={{ fontSize: 12 }}>{t('ui.landing.phone_series')}</b>
                      <div className="p-sub">{t('ui.landing.phone_series_sub')}</div>
                    </div>
                  </div>
                  <div className="p-card p-row">
                    <span className="p-ico">🎬</span>
                    <div style={{ flex: 1 }}>
                      <b style={{ fontSize: 12 }}>{t('ui.landing.phone_video')}</b>
                      <div className="p-sub">{t('ui.landing.phone_video_sub')}</div>
                    </div>
                  </div>
                </div>
                <div className="p-tabbar"><span className="on">🏠</span><span>📖</span><span>📝</span><span>👤</span></div>
              </div>
            </div>
            <div className="float-card fc-1">
              <span className="badge-icon">🏆</span>
              <div>
                <div className="big">٪92</div>
                <div className="small">{t('ui.landing.success_rate')}</div>
              </div>
            </div>
            <div className="float-card fc-2">
              <span className="badge-icon">✅</span>
              <div>
                <div className="big">{t('ui.landing.mock_exam')}</div>
                <div className="small">{t('ui.landing.mock_exam_sub')}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ MARQUEE ============ */}
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((dup) => (
            <div key={dup}>
              {[
                t('ui.landing.marquee_1'), t('ui.landing.marquee_2'), t('ui.landing.marquee_3'),
                t('ui.landing.marquee_4'), t('ui.landing.marquee_5'), t('ui.landing.marquee_6'),
              ].map((m, i) => (
                <span key={i} style={{ display: 'contents' }}><b>{m}</b><span className="sep">✦</span></span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ============ APP SHOTS ============ */}
      <section className="section shots" id="app">
        <div className="wrap">
          <div className="shots-head">
            <div className="sec-head">
              <span className="kicker">{t('ui.landing.shots_kicker')}</span>
              <h2>{t('ui.landing.shots_title')}</h2>
              <p>{t('ui.landing.shots_sub')}</p>
            </div>
            <div className="shots-nav">
              <button type="button" aria-label={t('ui.landing.prev')} onClick={() => scrollShots(-1)}>{isRtl ? '→' : '←'}</button>
              <button type="button" aria-label={t('ui.landing.next')} onClick={() => scrollShots(1)}>{isRtl ? '←' : '→'}</button>
            </div>
          </div>
        </div>
        <div className="wrap shots-bleed">
          <div className="shots-track" ref={trackRef}>
            {/* Shot 1: Quiz */}
            <figure className="shot">
              <div className="phone"><div className="p-screen">
                <div className="p-status"><span>9:41</span><span>●●● ⌁ ▮</span></div>
                <div className="p-body">
                  <div className="p-row" style={{ justifyContent: 'space-between' }}>
                    <b style={{ fontSize: 12 }}>{t('ui.landing.shot1_q')}</b>
                    <span className="p-pill" style={{ background: '#FFE3DC', color: '#C2330F' }}>⏱ 0:42</span>
                  </div>
                  <div className="p-bar"><i style={{ width: '40%' }} /></div>
                  <div className="p-img"><span className="sign">50</span></div>
                  <div className="p-h" style={{ fontSize: 13.5 }}>{t('ui.landing.shot1_prompt')}</div>
                  <div className="p-opt"><span className="k">{t('ui.landing.opt_a')}</span> {t('ui.landing.shot1_o1')}</div>
                  <div className="p-opt sel"><span className="k">{t('ui.landing.opt_b')}</span> {t('ui.landing.shot1_o2')}</div>
                  <div className="p-opt"><span className="k">{t('ui.landing.opt_c')}</span> {t('ui.landing.shot1_o3')}</div>
                </div>
                <div className="p-tabbar"><span>🏠</span><span>📖</span><span className="on">📝</span><span>👤</span></div>
              </div></div>
              <figcaption className="shot-cap">{t('ui.landing.shot1_cap')}</figcaption>
            </figure>

            {/* Shot 2: Exam result */}
            <figure className="shot">
              <div className="phone"><div className="p-screen">
                <div className="p-status"><span>9:41</span><span>●●● ⌁ ▮</span></div>
                <div className="p-body" style={{ textAlign: 'center' }}>
                  <div className="p-h">{t('ui.landing.shot2_title')}</div>
                  <div className="p-sub">{t('ui.landing.shot2_sub')}</div>
                  <div className="p-ring"><div>27/30<small>{t('ui.landing.shot2_pass')}</small></div></div>
                  <div className="p-card p-row" style={{ textAlign: 'start' }}>
                    <span className="p-ico">✅</span>
                    <div style={{ flex: 1 }}><b style={{ fontSize: 12 }}>{t('ui.landing.shot2_correct')}</b></div>
                  </div>
                  <div className="p-card p-row" style={{ textAlign: 'start' }}>
                    <span className="p-ico">📌</span>
                    <div style={{ flex: 1 }}>
                      <b style={{ fontSize: 12 }}>{t('ui.landing.shot2_review')}</b>
                      <div className="p-sub">{t('ui.landing.shot2_review_sub')}</div>
                    </div>
                  </div>
                </div>
                <div className="p-tabbar"><span>🏠</span><span>📖</span><span className="on">📝</span><span>👤</span></div>
              </div></div>
              <figcaption className="shot-cap">{t('ui.landing.shot2_cap')}</figcaption>
            </figure>

            {/* Shot 3: Video lessons */}
            <figure className="shot">
              <div className="phone"><div className="p-screen">
                <div className="p-status"><span>9:41</span><span>●●● ⌁ ▮</span></div>
                <div className="p-body">
                  <div className="p-h">{t('ui.landing.shot3_title')}</div>
                  <div className="p-sub">{t('ui.landing.shot3_sub')}</div>
                  <div className="p-video"><span className="play">▶</span></div>
                  <div className="p-card p-row">
                    <span className="p-ico">🚦</span>
                    <div style={{ flex: 1 }}><b style={{ fontSize: 12 }}>{t('ui.landing.shot3_l1')}</b>
                      <div className="p-sub">{t('ui.landing.shot3_l1_sub')}</div></div>
                    <span style={{ color: '#1F8A5B' }}>✓</span>
                  </div>
                  <div className="p-card p-row">
                    <span className="p-ico">🛑</span>
                    <div style={{ flex: 1 }}><b style={{ fontSize: 12 }}>{t('ui.landing.shot3_l2')}</b>
                      <div className="p-sub">{t('ui.landing.shot3_l2_sub')}</div></div>
                  </div>
                  <div className="p-card p-row">
                    <span className="p-ico">🌙</span>
                    <div style={{ flex: 1 }}><b style={{ fontSize: 12 }}>{t('ui.landing.shot3_l3')}</b>
                      <div className="p-sub">{t('ui.landing.shot3_l3_sub')}</div></div>
                  </div>
                </div>
                <div className="p-tabbar"><span>🏠</span><span className="on">📖</span><span>📝</span><span>👤</span></div>
              </div></div>
              <figcaption className="shot-cap">{t('ui.landing.shot3_cap')}</figcaption>
            </figure>

            {/* Shot 4: Progress */}
            <figure className="shot">
              <div className="phone"><div className="p-screen">
                <div className="p-status"><span>9:41</span><span>●●● ⌁ ▮</span></div>
                <div className="p-body">
                  <div className="p-h">{t('ui.landing.shot4_title')}</div>
                  <div className="p-sub">{t('ui.landing.shot4_sub')}</div>
                  <div className="p-card">
                    <div className="p-chart">
                      <i style={{ height: '40%' }} /><i style={{ height: '55%' }} className="on" />
                      <i style={{ height: '48%' }} /><i style={{ height: '70%' }} className="on" />
                      <i style={{ height: '62%' }} /><i style={{ height: '88%' }} className="on" />
                      <i style={{ height: '95%' }} className="on" />
                    </div>
                  </div>
                  <div className="p-card">
                    <div className="p-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                      <b style={{ fontSize: 12 }}>{t('ui.landing.shot4_t1')}</b><span className="p-sub">٪62</span>
                    </div>
                    <div className="p-bar"><i style={{ width: '62%', background: '#E8472B' }} /></div>
                  </div>
                  <div className="p-card">
                    <div className="p-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                      <b style={{ fontSize: 12 }}>{t('ui.landing.shot4_t2')}</b><span className="p-sub">٪91</span>
                    </div>
                    <div className="p-bar"><i style={{ width: '91%' }} /></div>
                  </div>
                </div>
                <div className="p-tabbar"><span>🏠</span><span>📖</span><span>📝</span><span className="on">👤</span></div>
              </div></div>
              <figcaption className="shot-cap">{t('ui.landing.shot4_cap')}</figcaption>
            </figure>

            {/* Shot 5: Review mistakes */}
            <figure className="shot">
              <div className="phone"><div className="p-screen">
                <div className="p-status"><span>9:41</span><span>●●● ⌁ ▮</span></div>
                <div className="p-body">
                  <div className="p-h">{t('ui.landing.shot5_title')}</div>
                  <div className="p-sub">{t('ui.landing.shot5_sub')}</div>
                  <div className="p-img"><span className="sign" style={{ borderColor: '#1B46CC', fontSize: 9 }}>⬆</span></div>
                  <div className="p-card">
                    <b style={{ fontSize: 12 }}>{t('ui.landing.shot5_why')}</b>
                    <div className="p-sub" style={{ marginTop: 4 }}>{t('ui.landing.shot5_explain')}</div>
                  </div>
                  <div className="p-opt"><span className="k" style={{ background: '#FFE3DC', borderColor: '#E8472B', color: '#C2330F' }}>✗</span> {t('ui.landing.shot5_your')}</div>
                  <div className="p-opt sel"><span className="k">✓</span> {t('ui.landing.shot5_right')}</div>
                </div>
                <div className="p-tabbar"><span>🏠</span><span className="on">📖</span><span>📝</span><span>👤</span></div>
              </div></div>
              <figcaption className="shot-cap">{t('ui.landing.shot5_cap')}</figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ============ HOW IT WORKS ============ */}
      <section className="section how" id="how">
        {/* Abstract 3D crystalline background (faint, behind the content) */}
        <svg className="how-bg" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="howFacetA" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e8edf6" />
            </linearGradient>
            <linearGradient id="howFacetB" x1="1" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#eef2f9" /><stop offset="1" stopColor="#dfe6f2" />
            </linearGradient>
            <linearGradient id="howFacetC" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#f4f7fc" /><stop offset="1" stopColor="#e3e9f4" />
            </linearGradient>
          </defs>
          <g>
            <polygon points="0,0 320,0 120,240" fill="url(#howFacetA)" />
            <polygon points="320,0 120,240 430,210" fill="url(#howFacetB)" />
            <polygon points="320,0 720,0 430,210" fill="url(#howFacetC)" />
            <polygon points="720,0 430,210 820,260" fill="url(#howFacetA)" />
            <polygon points="720,0 1200,0 820,260" fill="url(#howFacetB)" />
            <polygon points="1200,0 1200,300 820,260" fill="url(#howFacetC)" />
            <polygon points="0,0 120,240 0,360" fill="url(#howFacetB)" />
            <polygon points="0,360 120,240 250,470" fill="url(#howFacetC)" />
            <polygon points="120,240 430,210 250,470" fill="url(#howFacetA)" />
            <polygon points="250,470 430,210 620,500" fill="url(#howFacetB)" />
            <polygon points="430,210 820,260 620,500" fill="url(#howFacetC)" />
            <polygon points="620,500 820,260 980,540" fill="url(#howFacetA)" />
            <polygon points="820,260 1200,300 980,540" fill="url(#howFacetB)" />
            <polygon points="980,540 1200,300 1200,600" fill="url(#howFacetC)" />
            <polygon points="0,360 250,470 0,600" fill="url(#howFacetA)" />
            <polygon points="250,470 620,500 360,600" fill="url(#howFacetB)" />
            <polygon points="0,600 250,470 360,600" fill="url(#howFacetC)" />
            <polygon points="360,600 620,500 720,600" fill="url(#howFacetA)" />
            <polygon points="620,500 980,540 720,600" fill="url(#howFacetC)" />
            <polygon points="720,600 980,540 1200,600" fill="url(#howFacetB)" />
          </g>
        </svg>
        <span className="how-veil" aria-hidden="true" />

        <div className="wrap">
          <div className="sec-head center">
            <span className="kicker">{t('ui.landing.how_kicker')}</span>
            <h2>{t('ui.landing.how_title')}</h2>
          </div>
          <div className="steps">
            {/* Animated flowing dashed line connecting the steps (SVG stroke-dashoffset) */}
            <span className="steps-line steps-line-h" aria-hidden="true">
              <svg viewBox="0 0 100 6" preserveAspectRatio="none"><line x1="0" y1="3" x2="100" y2="3" /></svg>
            </span>
            <span className="steps-line steps-line-v" aria-hidden="true">
              <svg viewBox="0 0 6 100" preserveAspectRatio="none"><line x1="3" y1="0" x2="3" y2="100" /></svg>
            </span>
            {['s1', 's2', 's3'].map((s, i) => (
              <div className="step reveal" key={s}>
                <div className="step-num">{i + 1}</div>
                <h3>{t(`ui.landing.${s}_title`)}</h3>
                <p>{t(`ui.landing.${s}_desc`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ SCHOOLS BAND ============ */}
      <section className="section schools">
        <div className="wrap schools-grid">
          <div>
            <span className="kicker" style={{ color: 'var(--primary)' }}>{t('ui.landing.schools_kicker')}</span>
            <h2>{t('ui.landing.schools_title')}</h2>
            <p>{t('ui.landing.schools_sub')}</p>
            <a
              className="btn btn-primary"
              href="#cta"
              onClick={(e) => { e.preventDefault(); document.getElementById('cta')?.scrollIntoView({ behavior: 'smooth' }); }}
            >
              {t('ui.landing.schools_cta')}
            </a>
          </div>
          <div className="school-points">
            {[
              { pi: '📋', k: 'sp1' }, { pi: '🏷️', k: 'sp2' }, { pi: '📈', k: 'sp3' },
            ].map((p) => (
              <div className="school-point" key={p.k}>
                <span className="pi">{p.pi}</span>
                <div><b>{t(`ui.landing.${p.k}_title`)}</b><span>{t(`ui.landing.${p.k}_desc`)}</span></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ REVIEWS (stacked-card scroll) ============ */}
      <section className="section reviews-stack" id="reviews" ref={reviewsSecRef}>
        <div className="wrap">
          <div className="sec-head center">
            <span className="kicker">{t('ui.landing.reviews_kicker')}</span>
            <h2>{t('ui.landing.reviews_title')}</h2>
          </div>
          <div className="reviews-wrapper" ref={reviewsWrapRef}>
            {[
              { c: '#E8472B', i: 'س', k: 'r1', bg: '#ffffff' },
              { c: '#1F8A5B', i: 'م', k: 'r2', bg: '#f4f8fd' },
              { c: '#2457F5', i: 'ك', k: 'r3', bg: '#fff8f0' },
            ].map((r, i) => (
              <article className="review-card" key={r.k} ref={(el) => { reviewCardsRef.current[i] = el; }} style={{ background: r.bg }}>
                <div className="review-head">
                  <span className="av" style={{ background: r.c }}>{r.i}</span>
                  <div className="review-who-text">
                    <b>{t(`ui.landing.${r.k}_name`)}</b>
                    <span>{t(`ui.landing.${r.k}_meta`)}</span>
                  </div>
                  <div className="stars">★★★★★</div>
                </div>
                <p className="review-quote">{t(`ui.landing.${r.k}_text`)}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ============ FAQ ============ */}
      <section className="section features" id="faq">
        <div className="wrap">
          <div className="sec-head center">
            <span className="kicker">{t('ui.landing.nav_faq')}</span>
            <h2>{t('ui.landing.faq_title')}</h2>
          </div>
          <div className="faq-list">
            {['q1', 'q2', 'q3', 'q4', 'q5', 'q6'].map((q, i) => (
              <details className="faq-item" key={q} open={i === 0}>
                <summary>{t(`ui.landing.${q}_q`)} <span className="plus">+</span></summary>
                <p className="faq-a">{t(`ui.landing.${q}_a`)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ============ FINAL CTA ============ */}
      <section className="section" id="cta">
        <div className="wrap">
          <div className="final">
            <h2>{t('ui.landing.final_title')}</h2>
            <p>{t('ui.landing.final_sub')}</p>
            <a
              className="btn btn-primary btn-lg whatsapp-cta"
              href="https://wa.me/21670123456"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="wa-ico" aria-hidden="true">
                <svg viewBox="0 0 32 32" width="22" height="22" fill="currentColor"><path d="M16 3C9.4 3 4 8.4 4 15c0 2.1.5 4.1 1.6 5.9L4 29l8.3-1.6c1.7.9 3.6 1.4 5.7 1.4 6.6 0 12-5.4 12-12S22.6 3 16 3zm0 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7.7.7-3.6-.2-.4c-1-1.6-1.5-3.4-1.5-5.3 0-5.4 4.4-9.8 9.8-9.8s9.8 4.4 9.8 9.8-4.1 9.2-9.5 9.2zm5.4-7.2c-.3-.1-1.8-.9-2-.9-.3-.1-.5-.1-.7.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5 4.5.7.3 1.2.5 1.7.6.7.2 1.3.2 1.8.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.2-.6-.4z" /></svg>
              </span>
              {t('ui.landing.final_cta')}
            </a>
            <p className="note">{t('ui.landing.final_note')}</p>
          </div>
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="footer">
        <div className="wrap">
          <div className="footer-grid">
            <div>
              {Logo}
              <p className="footer-about">{t('ui.landing.footer_about')}</p>
            </div>
            <div>
              <h4>{t('ui.landing.footer_platform')}</h4>
              <ul>
                <li><a href="#app">{t('ui.landing.shots_kicker')}</a></li>
                <li><a href="#how">{t('ui.landing.nav_how')}</a></li>
                <li><a href="#faq">{t('ui.landing.nav_faq')}</a></li>
              </ul>
            </div>
            <div>
              <h4>{t('ui.landing.schools_kicker')}</h4>
              <ul>
                <li><Link to="/login">{t('ui.landing.footer_join')}</Link></li>
                <li><Link to="/login">{t('ui.landing.footer_dashboard')}</Link></li>
                <li><a href="#reviews">{t('ui.landing.footer_stories')}</a></li>
              </ul>
            </div>
            <div>
              <h4>{t('ui.landing.footer_contact')}</h4>
              <ul className="contact">
                <li><span className="ic">✉</span> contact@massar.tn</li>
                <li><span className="ic">☎</span> 70 123 456 (216+)</li>
                <li><span className="ic">📍</span> {t('ui.landing.footer_city')}</li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <span>{t('ui.landing.footer_rights')}</span>
            <div className="socials">
              <a href="#" aria-label="Facebook">f</a>
              <a href="#" aria-label="Instagram">◎</a>
              <a href="#" aria-label="YouTube">▶</a>
              <a href="#" aria-label="TikTok">♪</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp contact button */}
      <a
        href="https://wa.me/21670123456"
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t('ui.landing.final_cta')}
        title={t('ui.landing.final_cta')}
        className="wa-fab"
      >
        <span className="wa-fab-dot" />
        <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
          <path d="M16 3C9.4 3 4 8.4 4 15c0 2.1.5 4.1 1.6 5.9L4 29l8.3-1.6c1.7.9 3.6 1.4 5.7 1.4 6.6 0 12-5.4 12-12S22.6 3 16 3zm0 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7.7.7-3.6-.2-.4c-1-1.6-1.5-3.4-1.5-5.3 0-5.4 4.4-9.8 9.8-9.8s9.8 4.4 9.8 9.8-4.1 9.2-9.5 9.2zm5.4-7.2c-.3-.1-1.8-.9-2-.9-.3-.1-.5-.1-.7.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.1-.7-1.6-.9-2.2-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5 4.5.7.3 1.2.5 1.7.6.7.2 1.3.2 1.8.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.2-.6-.4z" />
        </svg>
      </a>
    </div>
  );
}
