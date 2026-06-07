import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Snackbar } from '@mui/material';
import AppLayout from '@/layouts/AppLayout';
import ConfirmPopup from '@/components/ui/ConfirmPopup';
import InputError from '@/components/ui/InputError';
import Loader from '@/components/ui/Loader';
import api from '@/lib/api';

const CHAPTER_DISPLAY_ORDER = {
  ch1_signalisation: 1,
  ch2_arret_stationnement: 2,
  ch3_croisement_depassement: 3,
  ch4_eclairage: 4,
  ch5_regles_circulation: 5,
  ch6_premiers_secours: 6,
  ch6_priorite: 7,
  ch7_infractions_sanctions: 8,
  ch8_eco_conduite: 9,
  ch9_entretien_vehicule: 10,
  ch10_conditions_climatiques: 11,
  final_exam: 999,
};

const TIMEOUT_NO_ANSWER = '__timeout_no_answer__';
const COMPLETION_TRANSITION_MS = 900;

export default function Quiz() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const chapterParam = searchParams.get('chapter') ?? '';

  const [state, setState] = useState('loading');
  // state: loading | chapters | active | result | completed | blocked
  const [chapters, setChapters] = useState([]);
  const [selectedChapter, setSelectedChapter] = useState(chapterParam);
  const [session, setSession] = useState(null);
  const [progress, setProgress] = useState(null);
  const [question, setQuestion] = useState(null);
  const [quizResult, setQuizResult] = useState(null);
  const [completedSession, setCompletedSession] = useState(null);
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, severity: 'info', message: '' });
  const [selectedOption, setSelectedOption] = useState('');
  const [isCompleting, setIsCompleting] = useState(false);
  const [isRouteLoading, setIsRouteLoading] = useState(false);
  const audioRef = useRef(null);
  const chaptersGridRef = useRef(null);
  const [scrolledDown, setScrolledDown] = useState(false);
  const completionTimeoutRef = useRef(null);
  const [chaptersGridMinHeight, setChaptersGridMinHeight] = useState(null);
  const hasLoadedQuizRef = useRef(false);

  // Timer state — per-question countdown
  const [timeLeft, setTimeLeft] = useState(null); // seconds remaining, null = no timer
  const timerIntervalRef = useRef(null);
  const autoSubmittingRef = useRef(false);

  useEffect(() => {
    const onScroll = () => setScrolledDown(window.scrollY > 200);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const syncChaptersGridHeight = useCallback(() => {
    const node = chaptersGridRef.current;
    if (!node) return;
    const nextHeight = Math.ceil(node.getBoundingClientRect().height);
    if (!nextHeight) return;
    setChaptersGridMinHeight((prev) => (prev === nextHeight ? prev : nextHeight));
  }, []);

  useEffect(() => {
    if (state !== 'chapters') return;
    const node = chaptersGridRef.current;
    if (!node) return;

    let frameId = null;
    const updateHeight = () => {
      if (frameId) cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(syncChaptersGridHeight);
    };

    updateHeight();

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        if (frameId) cancelAnimationFrame(frameId);
      };
    }

    const observer = new ResizeObserver(updateHeight);
    observer.observe(node);

    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [state, chapters, syncChaptersGridHeight]);

  const handleScrollToggle = () => {
    if (scrolledDown) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }
  };

  const clearTimer = useCallback(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setTimeLeft(null);
  }, []);

  const clearCompletionTimeout = useCallback(() => {
    if (completionTimeoutRef.current) {
      clearTimeout(completionTimeoutRef.current);
      completionTimeoutRef.current = null;
    }
  }, []);

  const startQuestionTimer = useCallback((seconds) => {
    if (!seconds || seconds <= 0) return;
    clearTimer();
    autoSubmittingRef.current = false;
    // The actual countdown is driven by the effect below so it can be paused
    // (e.g. while the "quit quiz" confirmation popup is open) and resumed.
    setTimeLeft(seconds);
  }, [clearTimer]);

  const applyData = useCallback((data) => {
    setErrors({});
    setShowCancelConfirm(false);
    clearCompletionTimeout();

    if (data.completedSession) {
      clearTimer();
      setQuizResult(data.quizResult ?? null);
      setProgress(data.progress ?? null);
      setSelectedOption('');
      setIsCompleting(true);
      completionTimeoutRef.current = setTimeout(() => {
        setSession(null);
        setProgress(null);
        setQuestion(null);
        setQuizResult(null);
        setSelectedOption('');
        setCompletedSession(data.completedSession);
        setSelectedChapter(data.selectedChapter ?? '');
        setIsCompleting(false);
        setState('completed');
        completionTimeoutRef.current = null;
      }, COMPLETION_TRANSITION_MS);
    } else if (data.session && data.question) {
      setCompletedSession(null);
      setSession(data.session);
      setProgress(data.progress);
      setQuestion(data.question);
      setQuizResult(data.quizResult ?? null);
      setSelectedOption('');
      setIsCompleting(false);
      setState('active');
      // Start per-question timer
      startQuestionTimer(data.question.response_time_seconds || 30);
    } else if (data.availableChapters) {
      clearTimer();
      setSession(null);
      setProgress(null);
      setQuestion(null);
      setQuizResult(null);
      setCompletedSession(null);
      setSelectedOption('');
      setIsCompleting(false);
      setChapters(
        Object.entries(data.availableChapters)
          .map(([key, ch]) => ({ key, ...ch }))
          .sort((a, b) => {
            const orderA = CHAPTER_DISPLAY_ORDER[a.key] ?? Number.MAX_SAFE_INTEGER;
            const orderB = CHAPTER_DISPLAY_ORDER[b.key] ?? Number.MAX_SAFE_INTEGER;

            if (orderA !== orderB) return orderA - orderB;
            return a.key.localeCompare(b.key);
          })
      );
      setSelectedChapter(data.selectedChapter ?? '');
      setState('chapters');
    } else {
      clearTimer();
      setSession(null);
      setProgress(null);
      setQuestion(null);
      setQuizResult(null);
      setCompletedSession(null);
      setSelectedOption('');
      setIsCompleting(false);
      setChapters([]);
      setState('chapters');
    }
  }, [clearCompletionTimeout, clearTimer, startQuestionTimer]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (chapterParam) params.set('chapter', chapterParam);

    if (hasLoadedQuizRef.current) {
      setIsRouteLoading(true);
    }

    api.get(`/candidate/quiz?${params}`)
      .then((data) => {
        if (cancelled) return;
        applyData(data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 403) setState('blocked');
      })
      .finally(() => {
        if (cancelled) return;
        hasLoadedQuizRef.current = true;
        setIsRouteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [chapterParam, applyData]);

  // Cleanup timer on unmount
  useEffect(() => () => {
    clearTimer();
    clearCompletionTimeout();
  }, [clearCompletionTimeout, clearTimer]);

  // Per-question countdown. Pauses while the quit-confirmation popup is open
  // and resumes (from the frozen value) when the user dismisses it.
  useEffect(() => {
    if (state !== 'active' || !question || showCancelConfirm) return;
    if (timeLeft == null || timeLeft <= 0) return;
    const id = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev == null) return prev;
        if (prev <= 1) {
          clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [state, question?.id, showCancelConfirm, timeLeft == null]);

  // Auto-submit when timer expires
  useEffect(() => {
    if (timeLeft === 0 && state === 'active' && question && !autoSubmittingRef.current) {
      autoSubmittingRef.current = true;
      api.post('/candidate/quiz/submit', {
        question_id: question.id,
        selected_option: selectedOption || TIMEOUT_NO_ANSWER,
      })
        .then((data) => { autoSubmittingRef.current = false; applyData(data); })
        .catch(() => { autoSubmittingRef.current = false; });
    }
  }, [timeLeft, state, question, selectedOption, applyData]);

  // Auto-play audio when question changes (invisible to candidate)
  useEffect(() => {
    if (question?.audio_url) {
      const audio = audioRef.current;
      if (audio) {
        audio.src = question.audio_url;
        audio.play().catch(() => {});
      }
    } else if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
  }, [question?.id, question?.audio_url]);

  const startQuiz = async (chapterKey) => {
    setProcessing(true);
    setErrors({});
    setIsRouteLoading(true);
    clearTimer(); // Reset timer for new session
    try {
      const data = await api.post('/candidate/quiz/start', { chapter: chapterKey });
      applyData(data);
    } catch (err) {
      if (err.status === 403 && err.message === 'final_exam_locked') {
        showSnackbar(t('ui.candidate_dashboard.final_exam_locked_hint'), 'warning');
      } else if (err.errors) {
        setErrors(err.errors);
      }
    } finally {
      setIsRouteLoading(false);
      setProcessing(false);
    }
  };

  const submitAnswer = async (e) => {
    e.preventDefault();
    setErrors({});
    const formData = Object.fromEntries(new FormData(e.target));
    if (!formData.selected_option) {
      setErrors({ selected_option: [t('ui.candidate_dashboard.select_option_prompt')] });
      return;
    }

    setProcessing(true);
    try {
      const data = await api.post('/candidate/quiz/submit', formData);
      applyData(data);
    } catch (err) {
      if (err.errors) setErrors(err.errors);
    } finally {
      setProcessing(false);
    }
  };

  const clearSelectedOptionError = () => {
    setErrors((prev) => {
      if (!prev?.selected_option) return prev;
      const next = { ...prev };
      delete next.selected_option;
      return next;
    });
  };

  const showSnackbar = useCallback((message, severity = 'info') => {
    if (!message) return;
    setSnackbar({ open: true, severity, message });
  }, []);

  const handleSnackbarClose = (_, reason) => {
    if (reason === 'clickaway') return;
    setSnackbar((prev) => ({ ...prev, open: false }));
  };

  useEffect(() => {
    if (!quizResult) return;

    const answeredLabel = quizResult.selected_option === TIMEOUT_NO_ANSWER
      ? t('ui.candidate_dashboard.quiz_no_answer')
      : quizResult.selected_option;
    const feedbackMessage = quizResult.is_correct
      ? t('ui.candidate_dashboard.quiz_correct_feedback', { correctAnswer: quizResult.correct_answer })
      : t('ui.candidate_dashboard.quiz_wrong_feedback', {
          selectedAnswer: answeredLabel,
          correctAnswer: quizResult.correct_answer,
        });

    showSnackbar(feedbackMessage, quizResult.is_correct ? 'success' : 'error');
  }, [quizResult, showSnackbar, t]);

  useEffect(() => {
    if (errors.selected_option?.[0]) {
      showSnackbar(errors.selected_option[0], 'warning');
      return;
    }

    if (errors.general?.[0]) {
      showSnackbar(errors.general[0], 'error');
    }
  }, [errors, showSnackbar]);

  const cancelQuiz = async () => {
    setShowCancelConfirm(false);
    setProcessing(true);
    setErrors({});
    setIsRouteLoading(true);
    try {
      const data = await api.post('/candidate/quiz/cancel');
      applyData(data);
    } catch (err) {
      if (err.status === 409) {
        setErrors({ general: [t('ui.candidate_dashboard.cancel_quiz_unavailable')] });
      } else if (err.status === 404) {
        setErrors({ general: [t('ui.candidate_dashboard.cancel_quiz_missing')] });
      } else if (err.errors && Object.keys(err.errors).length > 0) {
        setErrors(err.errors);
      } else {
        setErrors({ general: [t('ui.candidate_dashboard.cancel_quiz_failed')] });
      }
    } finally {
      setIsRouteLoading(false);
      setProcessing(false);
    }
  };

  const returnToQuizMenu = async () => {
    setProcessing(true);
    setIsRouteLoading(true);
    try {
      const data = await api.get('/candidate/quiz');
      applyData(data);
    } finally {
      setIsRouteLoading(false);
      setProcessing(false);
    }
  };

  const formatTime = (s) => {
    if (s == null) return null;
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  const timerClass = timeLeft != null
    ? timeLeft <= 10 ? 'cand-timer-danger' : timeLeft <= 30 ? 'cand-timer-warn' : 'cand-timer-safe'
    : '';
  const progressAnswered = progress ? Math.min(progress.answered, progress.total) : 0;
  const progressCurrentQuestion = progress ? Math.min(progress.answered + 1, progress.total) : 0;
  const progressPercent = progress?.total ? (progressAnswered / progress.total) * 100 : 0;
  const quizViewKey = `quiz-view-${state}-${chapterParam}-${session?.id ?? 'no-session'}-${completedSession?.id ?? 'no-completed'}`;
  const quizContentWidthClass = state === 'chapters' ? 'max-w-7xl' : 'max-w-4xl';

  const header = (
    <div className="cand-hero-bg candidate-page-hero quiz-page-hero cand-enter cand-d1 rounded-[2rem] px-8 py-10 text-center">
      <p className="cand-overline">اختبار التذكير الذكي</p>
      <h2 className="cand-display mt-3 text-3xl sm:text-4xl">اختبر معلوماتك.</h2>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#78716c]">
        أجب عن 10 أسئلة لترسيخ ردود فعلك قبل الامتحان.
      </p>
    </div>
  );

  /* ── Loading ── */
  if (state === 'loading' || isRouteLoading) {
    return <Loader message={t('ui.common.loading', 'Loading...')} showOrbit={false} />;
  }

  /* ── Blocked ── */
  if (state === 'blocked') {
    return (
      <AppLayout header={header} headerClassName="page-header-plain">
        <div className="py-10">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <section className="cand-card cand-enter cand-d1 border-amber-300/60 p-6 sm:p-8"
                     style={{ borderColor: 'rgba(217,119,6,0.35)' }}>
              <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="space-y-3">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 14.14 14.14"/></svg>
                  </div>
                  <h3 className="cand-display text-2xl">{t('ui.common.access_blocked')}</h3>
                  <p className="max-w-xl text-sm leading-7 text-[#78716c]">{t('ui.common.account_inactive')}</p>
                </div>
                <div className="flex items-center lg:justify-end">
                  <Link to="/dashboard" className="cand-btn cand-btn-primary">{t('ui.nav.dashboard')}</Link>
                </div>
              </div>
            </section>
          </div>
        </div>
      </AppLayout>
    );
  }

  /* ── All other states ── */
  return (
    <AppLayout header={state === 'chapters' ? header : null} headerClassName="page-header-plain">
      <audio ref={audioRef} style={{ display: 'none' }} />
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={handleSnackbarClose}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert
          onClose={handleSnackbarClose}
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
      <ConfirmPopup
        show={showCancelConfirm}
        title={t('ui.candidate_dashboard.cancel_quiz_title')}
        message={t('ui.candidate_dashboard.cancel_quiz_message')}
        onConfirm={cancelQuiz}
        onCancel={() => setShowCancelConfirm(false)}
      />
      <div
        key={quizViewKey}
        className="candidate-page-content-start pagination-swap pb-10"
      >
        <div className={`mx-auto ${quizContentWidthClass} space-y-8 px-4 sm:px-6 lg:px-8`}>

          {/* ── Completed Session ── */}
          {state === 'completed' && completedSession && (
            <div className="cand-card cand-celebrate overflow-hidden">
              <div className="px-6 py-8 sm:px-10 sm:py-10 text-center">
                {/* Decorative ring */}
                <div className="cand-enter cand-d1 mx-auto mb-6">
                  <svg viewBox="0 0 120 120" className="mx-auto h-28 w-28">
                    <circle cx="60" cy="60" r="52" className="cand-ring-track" strokeWidth="8" />
                    <circle cx="60" cy="60" r="52"
                      className="cand-ring-fill"
                      strokeWidth="8"
                      stroke={completedSession.score >= completedSession.total * 0.7 ? '#059669' : '#d97706'}
                      style={{
                        '--ring-circ': `${2 * Math.PI * 52}`,
                        '--ring-offset': `${2 * Math.PI * 52 * (1 - completedSession.score / completedSession.total)}`,
                      }}
                    />
                    <text x="60" y="55" textAnchor="middle" className="cand-ring-value" fontSize="28">
                      {completedSession.score}
                    </text>
                    <text x="60" y="75" textAnchor="middle" className="cand-ring-label">
                      / {completedSession.total}
                    </text>
                  </svg>
                </div>

                <p className="cand-overline cand-enter cand-d2">انتهى الاختبار</p>
                {completedSession.chapter && (
                  <p className="mt-2 text-sm font-semibold tracking-wide text-[#a16207] cand-enter cand-d3">
                    {completedSession.chapter}
                  </p>
                )}
                <h3 className="cand-display mt-3 text-3xl cand-enter cand-d4">
                  النتيجة: {completedSession.score} / {completedSession.total}
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-[#78716c] cand-enter cand-d5">
                  {completedSession.score >= completedSession.total * 0.7
                    ? 'أحسنت، مستواك جيد.'
                    : completedSession.score >= completedSession.total * 0.5
                      ? 'النتيجة جيدة، ويمكنك التقدم أكثر.'
                      : 'واصل المراجعة، يمكنك تحقيق نتيجة أفضل.'}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3 cand-enter cand-d6">
                  {selectedChapter && (
                    <button type="button" onClick={returnToQuizMenu} disabled={processing}
                            className="cand-btn cand-btn-primary">
                      {t('ui.candidate_dashboard.return_to_quiz')}
                    </button>
                  )}
                  <Link to="/quiz/history" className="cand-btn cand-btn-ghost">السجل</Link>
                </div>
              </div>
            </div>
          )}

          {/* ── Quiz Result Feedback ── */}
          {false && state === 'active' && quizResult && (
            <div className={`cand-card cand-enter cand-d1 overflow-hidden ${quizResult.is_correct ? 'border-emerald-300/50' : 'border-amber-300/50'}`}
                 style={{ background: quizResult.is_correct ? '#f0fdf4' : '#fffbeb' }}>
              <div className="px-6 py-5 sm:px-8">
                <div className="flex items-start gap-4">
                  {/* Icon */}
                  <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white ${quizResult.is_correct ? 'bg-emerald-500' : 'bg-amber-500'}`}>
                    {quizResult.is_correct
                      ? <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      : <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    }
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="cand-display text-xl">
                      {quizResult.is_correct ? 'إجابة صحيحة' : 'إجابة غير صحيحة'}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#78716c]">
                      إجابتك: <span className="font-semibold text-[#1c1917]">{quizResult.selected_option}</span>
                      {' | '}
                      الإجابة الصحيحة: <span className="font-semibold text-[#059669]">{quizResult.correct_answer}</span>
                    </p>
                    {quizResult.explanation && (
                      <div className="mt-3 rounded-xl border border-[#d6c4ac]/30 bg-white/60 p-4 text-sm leading-relaxed text-[#44403c]">
                        {quizResult.explanation}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── Active Question ── */}
          {state === 'active' && session && progress && question && (
            <>
              {/* Progress bar */}
              <div className="cand-card cand-enter cand-d1 px-5 py-4 sm:px-6">
                <div className="flex items-center justify-between">
                  <div>
                    {session.question_category && (
                      <p className="cand-overline">{session.chapter_label}</p>
                    )}
                    <p className="mt-0.5 text-sm font-semibold text-[#1c1917]">
                      السؤال {progressCurrentQuestion} / {progress.total}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    {timeLeft != null && (
                      <span className={`cand-timer text-lg ${timerClass}`}>
                        <svg className="me-1.5 inline h-4 w-4 align-[-2px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                        {formatTime(timeLeft)}
                      </span>
                    )}
                    <span className="rounded-full bg-[#fef3c7] px-3 py-1 text-xs font-bold text-[#92400e]">
                      النتيجة: {progress.score}
                    </span>
                  </div>
                </div>
                {/* Warm progress track */}
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#f5e6d3]">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#c2410c] to-[#d97706] transition-all duration-500"
                       style={{ width: `${progressPercent}%` }} />
                </div>
              </div>

              {/* Question card */}
              <form key={question.id} onSubmit={submitAnswer} className="cand-card cand-enter cand-d2 space-y-6 px-6 py-6 sm:px-8 sm:py-8">
                <input type="hidden" name="question_id" value={question.id} />
                <div>
                  <p className="cand-overline">السؤال</p>
                  <h3 className="cand-display mt-3 text-2xl">{question.question_text}</h3>
                  {question.image_url && (
                    <img src={question.image_url} alt="توضيح للحالة"
                         className="mt-5 rounded-2xl border border-[#d6c4ac]/30 shadow-sm" />
                  )}
                </div>

                <div className="space-y-3">
                  {false && errors.selected_option?.[0] && (
                    <div
                      role="alert"
                      className="flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-[#fff7ed] via-[#fffbeb] to-[#ffffff] px-4 py-3 text-sm shadow-[0_12px_30px_-24px_rgba(217,119,6,0.45)]"
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fef3c7] text-[#c2410c]">
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 9v4" />
                          <path d="M12 17h.01" />
                          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#9a3412]">{t('ui.candidate_dashboard.select_option_title')}</p>
                        <p className="mt-0.5 text-[#7c2d12]">{errors.selected_option[0]}</p>
                      </div>
                    </div>
                  )}
                  {(question.options ?? []).sort((a, b) => a.option_id - b.option_id).map((option, idx) => {
                    const isSelected = selectedOption === option.option_id;

                    return (
                      <label key={option.option_id}
                             className={`cand-option cand-enter cand-d${Math.min(idx + 3, 9)} ${isSelected ? 'cand-option-selected' : ''}`}>
                        <input type="radio" name="selected_option" value={option.option_id}
                               className="sr-only peer"
                               checked={selectedOption === option.option_id}
                               onChange={() => {
                                 setSelectedOption(option.option_id);
                                 clearSelectedOptionError();
                               }}
                               aria-invalid={Boolean(errors.selected_option)} />
                        <span className="cand-option-badge peer-checked:bg-gradient-to-br peer-checked:from-[#c2410c] peer-checked:to-[#ea580c] peer-checked:text-white">
                          {option.option_id}
                        </span>
                        <span className={`text-sm font-semibold transition-colors ${isSelected ? 'text-[#9a3412]' : 'text-[#1c1917]'}`}>
                          {option.text}
                        </span>
                        <span className={`cand-option-check ${isSelected ? 'cand-option-check-visible' : ''}`} aria-hidden="true">
                          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </span>
                      </label>
                        );
                      })}
                  <InputError messages={errors.general} className="mt-2" />
                </div>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button type="submit" disabled={processing || isCompleting} className="cand-btn cand-btn-primary w-full sm:w-auto">
                  تأكيد الإجابة
                </button>
                  {progress.answered === 0 && !isCompleting && (
                    <button
                      type="button"
                      disabled={processing || isCompleting}
                      onClick={() => setShowCancelConfirm(true)}
                      className="cand-btn cand-btn-ghost w-full sm:w-auto"
                    >
                      {t('ui.candidate_dashboard.cancel_quiz')}
                    </button>
                  )}
                </div>
              </form>
            </>
          )}

          {/* ── Chapter Selection ── */}
          {state === 'chapters' && chapters.length > 0 && (() => {
            const regularChapters = chapters.filter(ch => ch.key !== 'final_exam');
            const finalExam = chapters.find(ch => ch.key === 'final_exam');
            return (
              <div className="space-y-8">
                <InputError messages={errors.chapter} className="mt-3" />

                <div
                  className="overflow-visible pt-2 transition-[min-height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={chaptersGridMinHeight ? { minHeight: chaptersGridMinHeight } : undefined}
                >
                  <div ref={chaptersGridRef} className="pagination-swap">
                    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                      {regularChapters.map((ch) => {
                        const isSelected = selectedChapter === ch.key;
                        return (
                      <div key={ch.key}
                           className={`cand-course-card cand-lift overflow-hidden ${isSelected ? 'ring-2 ring-[#c2410c]/40' : ''}`}>
                        {/* Banner */}
                        <div className="cand-course-banner min-h-[10rem]"
                             style={ch.cover_image_url
                               ? { backgroundImage: `linear-gradient(145deg, rgba(28,23,16,0.55), rgba(194,65,12,0.4)), url('${ch.cover_image_url}')`, backgroundSize: 'cover', backgroundPosition: 'center' }
                               : undefined}>
                          <p className="text-[0.65rem] font-bold uppercase tracking-[0.25em] text-white/65">فصل</p>
                          <h4 className="mt-2 line-clamp-2 text-lg font-extrabold leading-snug">{ch.label}</h4>
                          <p className="mt-2 line-clamp-2 max-w-xs text-xs leading-5 text-white/75">
                            {ch.sample_question || 'أسئلة مخصصة لهذا الفصل.'}
                          </p>
                          {!ch.cover_image_url && ch.visual?.icon && (
                            <div className="mt-3 inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-widest text-white/80">
                              {ch.visual.icon}
                            </div>
                          )}
                        </div>

                        {/* Info */}
                        <div className="flex flex-1 flex-col space-y-4 p-5">
                          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-widest text-[#78716c]">
                            <span>{ch.count} {ch.count > 1 ? 'أسئلة' : 'سؤال'}</span>
                            {isSelected && (
                              <span className="rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[0.65rem] font-bold text-[#92400e]">محدد</span>
                            )}
                          </div>

                          <div className="flex min-h-[5.5rem] items-center justify-between rounded-xl border border-[#d6c4ac]/25 bg-[#fef7ee] px-4 py-3 text-sm">
                            <div>
                              <p className="font-bold text-[#1c1917]">
                                {ch.average_percentage !== null && ch.average_percentage !== undefined ? `${ch.average_percentage}%` : 'لا توجد محاولات'}
                              </p>
                              <p className="text-xs text-[#78716c]">{ch.attempts > 0 ? 'متوسط هذا الفصل' : 'ابدأ هذا الفصل لرؤية متوسطك'}</p>
                            </div>
                            {ch.related_course_url && (
                              <Link to={ch.related_course_url} className="cand-btn cand-btn-ghost text-xs !px-3 !py-1.5">عرض الدرس</Link>
                            )}
                          </div>

                          <div className="mt-auto flex flex-wrap gap-2.5">
                            <Link to={`/quiz?chapter=${ch.key}`}
                                  className="cand-btn cand-btn-ghost text-xs"
                                  onClick={() => setSelectedChapter(ch.key)}>
                              عرض
                            </Link>
                            <button type="button" onClick={() => startQuiz(ch.key)} disabled={processing}
                                    className="cand-btn cand-btn-primary text-xs">
                              ابدأ
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                    </div>

                {/* ── Final Exam ── */}
                  </div>
                </div>
                {finalExam && (
                  <div className="cand-card-dark cand-grain cand-enter cand-d3 overflow-hidden rounded-[2rem]">
                    {/* Gradient accent strip */}
                    <div className="h-1.5 bg-gradient-to-r from-[#c2410c] via-[#ea580c] to-[#d97706]" />

                    <div className="px-6 py-8 sm:px-10 sm:py-10">
                      <div className="flex items-center gap-4">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-sm">
                          <svg className="h-7 w-7 text-[#fbbf24]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
                          </svg>
                        </div>
                        <div>
                          <p className="text-[0.65rem] font-bold uppercase tracking-[0.25em] text-[#d6c4ac]/70">الامتحان النهائي</p>
                          <h4 className="cand-display text-2xl !text-[#fef7ee]">{finalExam.label}</h4>
                        </div>
                      </div>
                      <p className="mt-5 max-w-lg text-sm leading-7 text-[#d6c4ac]/80">
                        اختبار شامل يجمع أسئلة من جميع الفصول. يحاكي الامتحان الحقيقي.
                      </p>
                    </div>

                    <div className="border-t border-white/8 px-6 py-5 sm:px-10">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-6 text-sm text-[#d6c4ac]/70">
                          <span>{finalExam.count} سؤال</span>
                          <div>
                            <p className="font-bold text-[#fef7ee]">
                              {finalExam.average_percentage !== null && finalExam.average_percentage !== undefined ? `${finalExam.average_percentage}%` : 'لا توجد محاولات'}
                            </p>
                            <p className="text-xs">{finalExam.attempts > 0 ? `${finalExam.attempts} محاولة` : 'لم تجتز بعد'}</p>
                          </div>
                        </div>
                        <button type="button" onClick={() => startQuiz('final_exam')} disabled={processing || finalExam.locked}
                                title={finalExam.locked ? t('ui.candidate_dashboard.final_exam_locked_hint') : undefined}
                                className="cand-btn cand-btn-primary disabled:cursor-not-allowed disabled:opacity-50">
                          {finalExam.locked ? t('ui.candidate_dashboard.final_exam_locked_btn') : t('ui.candidate_dashboard.final_exam_start')}
                        </button>
                      </div>
                      {finalExam.locked && (
                        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#fbbf24]/25 bg-[#fbbf24]/10 px-4 py-3 text-xs leading-6 text-[#fcd9a0]">
                          <svg className="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                          <span>{t('ui.candidate_dashboard.final_exam_locked_hint')}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {state === 'chapters' && chapters.length === 0 && (
            <div className="cand-card cand-enter cand-d1 px-6 py-8 text-center">
              <p className="text-sm text-[#78716c]">لا توجد أسئلة نشطة حاليًا.</p>
            </div>
          )}
        </div>
      </div>

      {/* Scroll toggle button */}
      <button
        type="button"
        onClick={handleScrollToggle}
        aria-label={scrolledDown ? 'Scroll to top' : 'Scroll to bottom'}
        style={{
          position: 'fixed',
          bottom: '1.5rem',
          insetInlineEnd: '1.5rem',
          zIndex: 50,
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
        onMouseEnter={e => (e.currentTarget.style.background = '#292524')}
        onMouseLeave={e => (e.currentTarget.style.background = '#1c1917')}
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
    </AppLayout>
  );
}
