import { useState, useEffect, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import PdfJsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker';

pdfjsLib.GlobalWorkerOptions.workerPort = new PdfJsWorker();

// Module-level cache keyed by URL.
// Pages are pre-rendered to data URLs and kept here so that when
// PdfCanvasViewer remounts (fullscreen toggle moves it from its inline
// DOM position into a React portal and vice-versa), the PDF renders
// instantly with no blank-screen reload cycle.
const pdfPageCache = new Map();

const RENDER_SCALE = 2;
const ZOOM_LEVELS = [50, 75, 100, 125, 150, 200];
const DEFAULT_ZOOM = 100;
const FULLSCREEN_DEFAULT_ZOOM = 50;
const MOBILE_FULLSCREEN_DEFAULT_ZOOM = 100;
const MOBILE_BREAKPOINT = 768;

function getIsMobileViewport() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < MOBILE_BREAKPOINT;
}

function getDefaultZoom(fullscreen, isMobileViewport) {
  if (!fullscreen) return DEFAULT_ZOOM;
  return isMobileViewport ? MOBILE_FULLSCREEN_DEFAULT_ZOOM : FULLSCREEN_DEFAULT_ZOOM;
}

export default function PdfCanvasViewer({ url, fullscreen }) {
  const scrollRef = useRef(null);
  const [pages, setPages] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isMobileViewport, setIsMobileViewport] = useState(getIsMobileViewport);
  const [zoomPct, setZoomPct] = useState(() => getDefaultZoom(fullscreen, getIsMobileViewport()));
  const [currentPage, setCurrentPage] = useState(1);
  const pageRefs = useRef({});

  useEffect(() => {
    const handleResize = () => {
      setIsMobileViewport(getIsMobileViewport());
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    setZoomPct(getDefaultZoom(fullscreen, isMobileViewport));
  }, [fullscreen, url, isMobileViewport]);

  // Load PDF + render ALL pages to off-screen canvases → store as data URLs
  useEffect(() => {
    let cancelled = false;
    setError(null);

    // Serve from cache immediately — avoids blank screen on fullscreen toggle.
    // Toggling fullscreen unmounts this component from its inline position and
    // mounts a fresh instance inside a React portal (or vice-versa). Without the
    // cache every toggle triggers a full PDF reload which shows a blank viewer.
    if (pdfPageCache.has(url)) {
      setPages(pdfPageCache.get(url));
      setLoading(false);
      return () => {};
    }

    setLoading(true);
    setPages([]);

    const task = pdfjsLib.getDocument({ url });

    task.promise
      .then(async (doc) => {
        if (cancelled) return;
        const rendered = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const vp = page.getViewport({ scale: RENDER_SCALE });
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          const ctx = canvas.getContext('2d');
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          rendered.push({
            num: i,
            dataUrl: canvas.toDataURL('image/png'),
            aspect: vp.height / vp.width,
          });
          if (cancelled) return;
        }
        if (!cancelled) {
          pdfPageCache.set(url, rendered);
          setPages(rendered);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(`Impossible de charger le PDF: ${err?.message || err}`);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      task.destroy?.();
    };
  }, [url]);

  // Track current page on scroll
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || pages.length === 0) return;
    const onScroll = () => {
      const top = el.scrollTop + 60;
      for (let i = pages.length; i >= 1; i--) {
        const img = pageRefs.current[i];
        if (img && img.offsetTop <= top) {
          setCurrentPage(i);
          break;
        }
      }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [pages]);

  const zoomIdx = ZOOM_LEVELS.indexOf(zoomPct);
  const zoomIn = () => { const i = ZOOM_LEVELS.indexOf(zoomPct); if (i < ZOOM_LEVELS.length - 1) setZoomPct(ZOOM_LEVELS[i + 1]); };
  const zoomOut = () => { const i = ZOOM_LEVELS.indexOf(zoomPct); if (i > 0) setZoomPct(ZOOM_LEVELS[i - 1]); };
  const resetZoom = () => setZoomPct(getDefaultZoom(fullscreen, isMobileViewport));

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-sm font-semibold text-red-500">{error}</p>
      </div>
    );
  }

  const imgWidth = zoomPct <= 100 ? `${zoomPct}%` : `${zoomPct}%`;

  return (
    <div className={fullscreen ? 'flex flex-1 flex-col min-h-0' : 'flex flex-col'}>
      {/* Toolbar */}
      <div className="sticky top-0 z-20 flex items-center justify-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5 sm:gap-3">
        <span className="text-xs font-semibold text-slate-500">{currentPage} / {pages.length}</span>
        <div className="mx-1 h-4 w-px bg-slate-300" />
        <button type="button" onClick={zoomOut} disabled={zoomIdx === 0} className="rounded-md p-1.5 text-slate-600 transition hover:bg-slate-200 disabled:opacity-30" title="Zoom -">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 12h14" /></svg>
        </button>
        <span className="min-w-[48px] text-center text-xs font-bold text-slate-700">{zoomPct}%</span>
        <button type="button" onClick={zoomIn} disabled={zoomIdx === ZOOM_LEVELS.length - 1} className="rounded-md p-1.5 text-slate-600 transition hover:bg-slate-200 disabled:opacity-30" title="Zoom +">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14" /><path d="M5 12h14" /></svg>
        </button>
        <button type="button" onClick={resetZoom} className="rounded-md px-2 py-1 text-[10px] font-semibold text-slate-500 transition hover:bg-slate-200 hover:text-slate-700">Reset</button>
      </div>

      {/* Pages */}
      <div
        ref={scrollRef}
        className={fullscreen ? 'flex-1 overflow-auto bg-slate-200' : 'h-[80vh] overflow-auto bg-slate-200 sm:h-[700px]'}
        onContextMenu={(e) => e.preventDefault()}
        onCopy={(e) => e.preventDefault()}
        style={{ userSelect: 'none', WebkitUserSelect: 'none' }}
      >
        <div className="flex flex-col items-center gap-2 p-2">
          {pages.map((p) => (
            <img
              key={p.num}
              ref={(el) => { if (el) pageRefs.current[p.num] = el; }}
              src={p.dataUrl}
              alt={`Page ${p.num}`}
              draggable={false}
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              style={{ width: imgWidth, maxWidth: zoomPct <= 100 ? '100%' : 'none' }}
              className="bg-white shadow-md"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
