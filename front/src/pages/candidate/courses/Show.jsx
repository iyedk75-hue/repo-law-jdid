import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/contexts/LocaleContext';
import AppLayout from '@/layouts/AppLayout';
import { SkeletonDetail } from '@/components/ui/Skeleton';
import Select from '@/components/ui/Select';
import PdfCanvasViewer from '@/components/PdfCanvasViewer';
import ScrollToggleButton from '@/components/ui/ScrollToggleButton';
import ScreenWatermark from '@/components/ui/ScreenWatermark';
import useContentProtection from '@/hooks/useContentProtection';
import api from '@/lib/api';

const MOBILE_BREAKPOINT = 768;

export default function CoursesShow() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { id } = useParams();
  useContentProtection();
  const [selectedResourceKey, setSelectedResourceKey] = useState('');

  const [course, setCourse] = useState(null);
  const [resourceItems, setResourceItems] = useState([]);
  const [selectedResource, setSelectedResource] = useState(null);
  const [categoryLabels, setCategoryLabels] = useState({});
  const [showArabicUnavailable, setShowArabicUnavailable] = useState(false);

  const audioRef = useRef(null);
  const [pdfFullscreen, setPdfFullscreen] = useState(false);
  const [audioRate, setAudioRate] = useState(1);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioCurrent, setAudioCurrent] = useState('0:00');
  const [audioDuration, setAudioDuration] = useState('0:00');
  const [audioStatus, setAudioStatus] = useState(t('ui.classroom.audio_status_idle'));

  // Load course + full resource details once — never re-runs on resource selection
  useEffect(() => {
    api.get(`/candidate/courses/${id}`).then((data) => {
      setCourse(data.course);
      setResourceItems(data.resourceItems ?? []);
      setCategoryLabels(data.categoryLabels ?? {});
      setShowArabicUnavailable(data.showArabicUnavailable ?? false);
    });
  }, [id]);

  // Derive selectedResource locally from already-loaded items — zero network requests
  useEffect(() => {
    if (!selectedResourceKey) {
      setSelectedResource(null);
      return;
    }
    const found = resourceItems.find((r) => r.key === selectedResourceKey) ?? null;
    setSelectedResource(found);
  }, [selectedResourceKey, resourceItems]);

  useEffect(() => {
    if (!pdfFullscreen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPdfFullscreen(false);
      }
    };

    const lockBodyScroll = typeof window !== 'undefined' && window.innerWidth >= MOBILE_BREAKPOINT;
    if (lockBodyScroll) {
      document.body.style.overflow = 'hidden';
    }
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      if (lockBodyScroll) {
        document.body.style.overflow = '';
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [pdfFullscreen]);

  useEffect(() => {
    if (selectedResource?.viewer_kind !== 'pdf' && pdfFullscreen) {
      setPdfFullscreen(false);
    }
  }, [selectedResource, pdfFullscreen]);

  const formatTime = (s) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const handleAudioTimeUpdate = () => {
    if (!audioRef.current) return;
    const { currentTime, duration } = audioRef.current;
    if (duration) {
      setAudioProgress((currentTime / duration) * 100);
      setAudioCurrent(formatTime(currentTime));
      setAudioDuration(formatTime(duration));
    }
  };

  const handleAudioSkip = (seconds) => {
    if (audioRef.current) audioRef.current.currentTime += seconds;
  };

  const handleRateChange = (rate) => {
    setAudioRate(rate);
    if (audioRef.current) audioRef.current.playbackRate = rate;
  };

  const handleProgressChange = (e) => {
    if (!audioRef.current) return;
    const pct = Number(e.target.value);
    audioRef.current.currentTime = (pct / 100) * audioRef.current.duration;
    setAudioProgress(pct);
  };

  const selectResource = (key) => {
    if (selectedResourceKey === key) {
      setPdfFullscreen(false);
      setSelectedResourceKey('');
      return;
    }

    setSelectedResourceKey(key);
  };

  const togglePdfFullscreen = () => {
    setPdfFullscreen((prev) => !prev);
  };

  if (!course) {
    return (
      <AppLayout>
        <div className="py-8">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SkeletonDetail />
          </div>
        </div>
      </AppLayout>
    );
  }

  const localizedTitle = locale === 'ar' ? (course.title_ar || course.title) : (course.title_fr || course.title);
  const localizedDescription = locale === 'ar' ? (course.description_ar || course.description) : (course.description_fr || course.description);
  const localizedContent = locale === 'ar' ? (course.content_ar || course.content) : (course.content_fr || course.content);
  const courseSummary = localizedDescription || t('ui.classroom.about_default');
  const pdfViewerPanel = selectedResource?.viewer_kind === 'pdf' ? (
    <div
      className={pdfFullscreen ? 'fixed inset-0 z-[100] flex flex-col bg-[#fef7ee]' : 'mt-6 overflow-hidden rounded-2xl'}
      style={pdfFullscreen ? undefined : { border: '1.5px solid rgba(214,196,172,0.35)', background: '#fff' }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="flex items-center justify-between gap-3 px-4 py-2.5"
        style={{ background: 'linear-gradient(135deg, #fef7ee, #fdf2e4)', borderBottom: '1px solid rgba(214,196,172,0.3)' }}
      >
        <span className="text-sm font-bold" style={{ color: '#1c1917' }}>
          {selectedResource.display_title}
        </span>
        <button type="button" onClick={togglePdfFullscreen} className="cand-btn cand-btn-primary text-xs">
          {pdfFullscreen ? (
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3v3a2 2 0 0 1-2 2H3" />
              <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
              <path d="M3 16h3a2 2 0 0 1 2 2v3" />
              <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
            </svg>
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8V5a2 2 0 0 1 2-2h3" />
              <path d="M16 3h3a2 2 0 0 1 2 2v3" />
              <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
              <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
            </svg>
          )}
          {pdfFullscreen ? t('ui.classroom.exit_fullscreen', 'Quitter le plein écran') : t('ui.classroom.fullscreen', 'Plein écran')}
        </button>
      </div>
      <PdfCanvasViewer url={selectedResource.viewer_url} fullscreen={pdfFullscreen} />
    </div>
  ) : null;

  return (
    <AppLayout>
      <ScreenWatermark />
      <div className="relative overflow-hidden py-8 sm:py-10">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(circle_at_top,rgba(251,191,36,0.18),transparent_42%),radial-gradient(circle_at_80%_10%,rgba(234,88,12,0.12),transparent_28%)]" />

        <div
          className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
          onContextMenu={(e) => e.preventDefault()}
          onCopy={(e) => e.preventDefault()}
        >
          <div className="space-y-6 sm:space-y-8">
            <section className="cand-card-dark cand-grain cand-enter cand-d1 relative overflow-hidden rounded-[2rem] p-6 sm:p-8 lg:p-10">
              {course.cover_url && (
                <div
                  className="absolute inset-0 opacity-25"
                  style={{
                    backgroundImage: `url('${course.cover_url}')`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                />
              )}
              <div
                className="absolute inset-0"
                style={{
                  background: 'radial-gradient(circle at 78% 18%, rgba(234,88,12,0.28), transparent 26%), radial-gradient(circle at 16% 82%, rgba(251,191,36,0.16), transparent 30%)',
                }}
              />

              <div className="relative z-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-end">
                <div className="max-w-3xl">
                  <span
                    className="inline-flex items-center rounded-full px-4 py-1.5 text-[0.72rem] font-bold uppercase tracking-[0.22em]"
                    style={{ background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(8px)', color: '#fef3c7' }}
                  >
                    {categoryLabels[course.category] ?? course.category}
                  </span>
                  <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl lg:text-[2.7rem]">
                    {localizedTitle}
                  </h1>
                  <p className="mt-4 max-w-2xl text-sm leading-7 sm:text-[0.95rem]" style={{ color: '#e7d8c5' }}>
                    {courseSummary}
                  </p>
                  {course.duration_minutes && (
                    <p className="mt-5 flex items-center gap-2 text-sm font-semibold" style={{ color: '#d6c4ac' }}>
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 6v6l4 2" />
                      </svg>
                      {t('ui.classroom.estimated_duration', { minutes: course.duration_minutes })}
                    </p>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
                  <div className="rounded-[1.5rem] border px-4 py-4" style={{ background: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(10px)' }}>
                    <p className="text-[0.68rem] font-bold uppercase tracking-[0.24em]" style={{ color: '#d6c4ac' }}>
                      {t('ui.classroom.status')}
                    </p>
                    <p className="mt-2 inline-flex items-center gap-2 text-sm font-bold" style={{ color: '#f5f5f4' }}>
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: '#10b981' }} />
                      {t('ui.classroom.active')}
                    </p>
                  </div>
                  <div className="rounded-[1.5rem] border px-4 py-4" style={{ background: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(10px)' }}>
                    <p className="text-[0.68rem] font-bold uppercase tracking-[0.24em]" style={{ color: '#d6c4ac' }}>
                      {t('ui.classroom.duration')}
                    </p>
                    <p className="mt-2 text-lg font-extrabold text-white">
                      {course.duration_minutes ? `${course.duration_minutes} min` : t('ui.classroom.free')}
                    </p>
                  </div>
                  <div className="rounded-[1.5rem] border px-4 py-4" style={{ background: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(10px)' }}>
                    <p className="text-[0.68rem] font-bold uppercase tracking-[0.24em]" style={{ color: '#d6c4ac' }}>
                      {t('ui.classroom.resources')}
                    </p>
                    <p className="mt-2 text-lg font-extrabold text-white">{resourceItems.length}</p>
                  </div>
                </div>
              </div>
            </section>

            <div className="grid gap-4">
              <div className="cand-card cand-enter cand-d2 flex items-start gap-4 p-5 sm:p-6" style={{ background: '#fffcf8', borderColor: 'rgba(214,196,172,0.35)' }}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: 'linear-gradient(135deg, #fef3c7, #fde68a)' }}>
                  <svg className="h-5 w-5" style={{ color: '#92400e' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 16v.01" />
                    <path d="M12 8v4" />
                  </svg>
                </span>
                <div>
                  <p className="text-sm font-bold" style={{ color: '#1c1917' }}>
                    {t('ui.classroom.protection_notice_title')}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed" style={{ color: '#78716c' }}>
                    {t('ui.classroom.protection_notice_body')}
                  </p>
                </div>
              </div>

              {showArabicUnavailable && (
                <div className="cand-card cand-enter cand-d2 flex items-start gap-4 p-5 sm:p-6" style={{ borderColor: '#d97706', background: 'linear-gradient(135deg, #fef3c7 0%, #fef7ee 100%)' }}>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl" style={{ background: 'linear-gradient(135deg, #d97706, #ea580c)', color: '#fff' }}>
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
                      <path d="M12 9v4" />
                      <path d="M12 17h.01" />
                    </svg>
                  </span>
                  <div>
                    <p className="text-sm font-bold" style={{ color: '#92400e' }}>
                      {t('ui.classroom.arabic_unavailable_title')}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed" style={{ color: '#a16207' }}>
                      {t('ui.classroom.arabic_unavailable_body')}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
              <div className="space-y-8">
                <section className="cand-card cand-enter cand-d3 p-6 sm:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="cand-overline">{t('ui.classroom.resources')}</p>
                      <h3 className="text-xl font-extrabold tracking-tight" style={{ color: '#1c1917' }}>
                        {t('ui.classroom.course_supports')}
                      </h3>
                      <p className="text-sm leading-relaxed" style={{ color: '#78716c' }}>
                        {t('ui.classroom.supports_intro')}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold" style={{ background: 'linear-gradient(135deg, #fef3c7, #fde68a)', color: '#92400e' }}>
                      {resourceItems.length} {t('ui.classroom.support_count', { count: resourceItems.length })}
                    </span>
                  </div>

                  {resourceItems.length > 0 ? (
                    <div className="mt-6 space-y-3">
                      {resourceItems.map((resource, idx) => {
                        const isSelected = selectedResourceKey === resource.key;
                        return (
                          <button
                            key={resource.key}
                            type="button"
                            onClick={() => selectResource(resource.key)}
                            className={`cand-resource-item cand-enter cand-d${Math.min(idx + 2, 9)} ${isSelected ? 'cand-resource-item-active' : ''}`}
                            aria-current={isSelected ? 'true' : 'false'}
                          >
                            <span className={`cand-resource-icon ${isSelected ? 'cand-resource-icon-active' : ''}`}>
                              {resource.viewer_kind === 'audio' ? (
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <path d="M11 5 6 9H3v6h3l5 4z" />
                                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                                  <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
                                </svg>
                              ) : resource.viewer_kind === 'video' ? (
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <rect x="2" y="4" width="20" height="16" rx="2" />
                                  <path d="m10 9 5 3-5 3z" />
                                </svg>
                              ) : (
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <path d="M6 4.5h9A2.5 2.5 0 0 1 17.5 7v12a.5.5 0 0 1-.8.4L12 16l-4.7 3.4a.5.5 0 0 1-.8-.4V7A2.5 2.5 0 0 1 6 4.5Z" />
                                </svg>
                              )}
                            </span>
                            <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                              <span className="text-sm font-bold" style={{ color: '#1c1917' }}>
                                {resource.display_title}
                              </span>
                              {resource.meta_label && (
                                <span className="text-xs" style={{ color: '#a16207' }}>
                                  {resource.meta_label}
                                </span>
                              )}
                            </span>
                            <span
                              className="shrink-0"
                              style={{
                                color: isSelected ? '#c2410c' : '#d6c4ac',
                                transform: isSelected ? 'rotate(90deg)' : 'rotate(0deg)',
                                transition: 'transform 0.25s ease, color 0.2s ease',
                                display: 'inline-flex',
                              }}
                              aria-hidden="true"
                            >
                              <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M7.3 4.3a1 1 0 0 1 1.4 0l5 5a1 1 0 0 1 0 1.4l-5 5a1 1 0 1 1-1.4-1.4L11.59 10 7.3 5.7a1 1 0 0 1 0-1.4Z" clipRule="evenodd" />
                              </svg>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-6 flex flex-col items-center rounded-2xl border-2 border-dashed px-8 py-10 text-center" style={{ borderColor: 'rgba(214,196,172,0.5)', background: '#fffcf8' }}>
                      <p className="text-sm font-bold" style={{ color: '#1c1917' }}>
                        {t('ui.classroom.resource_list_empty_title')}
                      </p>
                      <p className="mt-2 text-sm leading-relaxed" style={{ color: '#78716c' }}>
                        {t('ui.classroom.resource_list_empty_body')}
                      </p>
                    </div>
                  )}
                </section>

                {selectedResource && (
                  <section id="course-resource-viewer" className="cand-card cand-enter cand-d4 p-6 sm:p-8">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="cand-overline">{t('ui.classroom.selected_support')}</p>
                        <h3 className="mt-2 text-2xl font-extrabold tracking-tight" style={{ color: '#1c1917' }}>
                          {selectedResource.display_title}
                        </h3>
                        {selectedResource.meta_label && (
                          <p className="mt-1 text-sm" style={{ color: '#78716c' }}>
                            {selectedResource.meta_label}
                          </p>
                        )}
                      </div>
                      <span className="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold" style={{ background: 'linear-gradient(135deg, #fef3c7, #fde68a)', color: '#92400e' }}>
                        {selectedResource.type_label}
                      </span>
                    </div>

                    {selectedResource.viewer_kind === 'audio' ? (
                      <div className="mt-6 space-y-4 overflow-hidden rounded-2xl p-5" style={{ background: 'linear-gradient(145deg, #fef7ee 0%, #fdf2e4 100%)', border: '1.5px solid rgba(214,196,172,0.35)' }}>
                        <audio
                          ref={audioRef}
                          className="w-full"
                          controls
                          controlsList="nodownload noplaybackrate"
                          preload="metadata"
                          onTimeUpdate={handleAudioTimeUpdate}
                          onPlay={() => setAudioStatus('جارٍ')}
                          onPause={() => setAudioStatus(t('ui.classroom.audio_status_idle'))}
                          onLoadedMetadata={() => {
                            if (audioRef.current) setAudioDuration(formatTime(audioRef.current.duration));
                          }}
                        >
                          <source src={selectedResource.viewer_url} type={selectedResource.file_mime ?? 'audio/mpeg'} />
                        </audio>

                        <div className="flex flex-wrap items-center justify-between gap-3 text-sm" style={{ color: '#78716c' }}>
                          <div className="flex items-center gap-2">
                            <button type="button" className="cand-btn cand-btn-ghost text-xs" onClick={() => handleAudioSkip(-10)}>
                              {t('ui.classroom.audio_back')}
                            </button>
                            <button type="button" className="cand-btn cand-btn-ghost text-xs" onClick={() => handleAudioSkip(10)}>
                              {t('ui.classroom.audio_forward')}
                            </button>
                          </div>

                          <label className="flex items-center gap-2">
                            <span className="text-xs font-semibold" style={{ color: '#a16207' }}>
                              {t('ui.classroom.audio_speed')}
                            </span>
                            <Select
                              className="w-[7.25rem]"
                              variant="compact"
                              value={audioRate}
                              onChange={(nextValue) => handleRateChange(Number(nextValue))}
                              options={[
                                { value: 1, label: '1x' },
                                { value: 1.25, label: '1.25x' },
                                { value: 1.5, label: '1.5x' },
                                { value: 1.75, label: '1.75x' },
                              ]}
                            />
                          </label>
                        </div>

                        <div className="space-y-2">
                          <input type="range" min="0" max="100" value={audioProgress} onChange={handleProgressChange} className="w-full" style={{ accentColor: '#c2410c' }} />
                          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider" style={{ color: '#a16207' }}>
                            <span>{audioCurrent}</span>
                            <span>{audioStatus}</span>
                            <span>{audioDuration}</span>
                          </div>
                        </div>
                      </div>
                    ) : selectedResource.viewer_kind === 'video' ? (
                      <div className="mt-6 overflow-hidden rounded-2xl" style={{ background: '#1c1710', border: '1.5px solid rgba(61,46,31,0.4)' }} onContextMenu={(e) => e.preventDefault()}>
                        <video className="w-full" controls controlsList="nodownload noremoteplayback" disablePictureInPicture preload="metadata" onContextMenu={(e) => e.preventDefault()}>
                          <source src={selectedResource.viewer_url} type={selectedResource.file_mime ?? 'video/mp4'} />
                        </video>
                      </div>
                    ) : selectedResource.viewer_kind === 'pdf' ? (
                      pdfFullscreen ? null : pdfViewerPanel
                    ) : (
                      <article className="mt-6 rounded-2xl p-6" style={{ background: 'linear-gradient(145deg, #fef7ee 0%, #fdf2e4 100%)', border: '1.5px solid rgba(214,196,172,0.3)' }}>
                        {selectedResource.display_note_body ? (
                          <div className="prose prose-sm max-w-none text-sm leading-relaxed" style={{ color: '#44403c' }} dangerouslySetInnerHTML={{ __html: selectedResource.display_note_body.replace(/\n/g, '<br />') }} />
                        ) : (
                          <p className="text-sm" style={{ color: '#78716c' }}>
                            {t('ui.classroom.resource_empty')}
                          </p>
                        )}
                      </article>
                    )}
                  </section>
                )}

                <section className="cand-card cand-enter cand-d5 p-6 sm:p-8">
                  <p className="cand-overline">{t('ui.classroom.about_course')}</p>
                  <h3 className="mt-2 text-lg font-extrabold tracking-tight" style={{ color: '#1c1917' }}>
                    {localizedTitle}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed" style={{ color: '#78716c' }}>
                    {courseSummary}
                  </p>
                </section>

                {localizedContent && (
                  <section className="cand-card cand-enter cand-d6 p-6 sm:p-8">
                    <p className="cand-overline">{t('ui.classroom.content')}</p>
                    <h3 className="mt-2 text-lg font-extrabold tracking-tight" style={{ color: '#1c1917' }}>
                      {t('ui.classroom.content')}
                    </h3>
                    <div className="mt-3 text-sm leading-relaxed" style={{ color: '#78716c' }} dangerouslySetInnerHTML={{ __html: localizedContent.replace(/\n/g, '<br />') }} />
                  </section>
                )}
              </div>

              <aside className="xl:sticky xl:top-24">
                <div className="cand-card cand-enter cand-d4 p-6 sm:p-7">
                  <p className="cand-overline">{t('ui.classroom.quick_info')}</p>
                  <h3 className="mt-2 text-xl font-extrabold tracking-tight" style={{ color: '#1c1917' }}>
                    {t('ui.classroom.quick_info')}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: '#78716c' }}>
                    {selectedResource ? selectedResource.display_title : t('ui.classroom.supports_intro')}
                  </p>

                  <div className="mt-6 grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
                    <div className="rounded-2xl border px-4 py-4" style={{ borderColor: 'rgba(214,196,172,0.35)', background: '#fffcf8' }}>
                      <span className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: '#a16207' }}>
                        {t('ui.classroom.status')}
                      </span>
                      <p className="mt-2 inline-flex items-center gap-2 text-sm font-bold" style={{ color: '#059669' }}>
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: '#059669' }} />
                        {t('ui.classroom.active')}
                      </p>
                    </div>
                    <div className="rounded-2xl border px-4 py-4" style={{ borderColor: 'rgba(214,196,172,0.35)', background: '#fffcf8' }}>
                      <span className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: '#a16207' }}>
                        {t('ui.classroom.duration')}
                      </span>
                      <p className="mt-2 text-sm font-bold" style={{ color: '#1c1917' }}>
                        {course.duration_minutes ? `${course.duration_minutes} min` : t('ui.classroom.free')}
                      </p>
                    </div>
                    <div className="rounded-2xl border px-4 py-4" style={{ borderColor: 'rgba(214,196,172,0.35)', background: '#fffcf8' }}>
                      <span className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: '#a16207' }}>
                        {t('ui.classroom.resources')}
                      </span>
                      <p className="mt-2 text-sm font-bold" style={{ color: '#1c1917' }}>
                        {resourceItems.length}
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 space-y-4">
                    {selectedResource && (
                      <div className="rounded-2xl border px-4 py-4" style={{ borderColor: 'rgba(214,196,172,0.35)', background: 'linear-gradient(145deg, #fef7ee 0%, #fdf2e4 100%)' }}>
                        <div className="flex items-start justify-between gap-3 text-sm">
                          <span style={{ color: '#78716c' }}>{t('ui.classroom.selected_support')}</span>
                          <span className="text-end font-bold" style={{ color: '#1c1917' }}>
                            {selectedResource.type_label}
                          </span>
                        </div>
                        {selectedResource.meta_label && (
                          <p className="mt-2 text-xs leading-relaxed" style={{ color: '#a16207' }}>
                            {selectedResource.meta_label}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="space-y-3">
                      <Link to={`/quiz?chapter=${course.category}`} className="cand-btn cand-btn-primary w-full justify-center">
                        {t('ui.classroom.take_quiz')}
                      </Link>
                      <Link to="/courses" className="cand-btn cand-btn-ghost w-full justify-center">
                        {t('ui.classroom.back_to_courses')}
                      </Link>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>
      {pdfFullscreen && pdfViewerPanel ? createPortal(pdfViewerPanel, document.body) : null}
      <ScrollToggleButton />
    </AppLayout>
  );
}
