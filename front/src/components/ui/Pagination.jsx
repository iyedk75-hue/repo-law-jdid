/**
 * Pagination — modern orange-themed component with smart ellipsis.
 *
 * Props:
 *   page        {number}   current page (1-based)
 *   lastPage    {number}   total pages
 *   onPageChange {fn}      called with the new page number
 *   perPage     {number}   items per page (display only, optional)
 *   total       {number}   total items (display only, optional)
 *   className   {string}   extra wrapper class
 */
import { useTranslation } from 'react-i18next';

function buildPages(page, lastPage) {
  if (lastPage <= 7) return Array.from({ length: lastPage }, (_, i) => i + 1);
  const pages = [];
  pages.push(1);
  if (page > 3) pages.push('...');
  for (let p = Math.max(2, page - 1); p <= Math.min(lastPage - 1, page + 1); p++) {
    pages.push(p);
  }
  if (page < lastPage - 2) pages.push('...');
  pages.push(lastPage);
  return pages;
}

export default function Pagination({ page, lastPage, onPageChange, className = '' }) {
  const { t } = useTranslation();
  if (lastPage <= 1) return null;

  const pages = buildPages(page, lastPage);

  return (
    <div className={`pagination-bar ${className}`}>
      {/* Back button */}
      <button
        className="pagination-nav"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        <span>{t('ui.pagination.prev', 'Back')}</span>
      </button>

      {/* Page buttons */}
      <div className="pagination-pages">
        {pages.map((p, i) =>
          p === '...'
            ? <span key={`ellipsis-${i}`} className="pagination-ellipsis">…</span>
            : (
              <button
                key={p}
                className={`pagination-btn${p === page ? ' pagination-btn-active' : ''}`}
                onClick={() => onPageChange(p)}
                aria-current={p === page ? 'page' : undefined}
              >
                {p}
              </button>
            )
        )}
      </div>

      {/* Next button */}
      <button
        className="pagination-nav"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= lastPage}
        aria-label="Next"
      >
        <span>{t('ui.pagination.next', 'Next')}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>
    </div>
  );
}
