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

export default function Pagination({
  page,
  lastPage,
  onPageChange,
  pageSize,
  pageSizeOptions = [10, 25, 50],
  onPageSizeChange,
  className = '',
}) {
  const { t } = useTranslation();
  const showPageSize = typeof onPageSizeChange === 'function' && Number.isFinite(pageSize) && pageSize > 0;

  if (lastPage <= 1 && !showPageSize) return null;

  const pages = buildPages(page, lastPage);

  return (
    <div className={`pagination-shell ${className}`}>
      {showPageSize && (
        <label className="pagination-size-pill">
          <select
            className="pagination-size-select"
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            aria-label={t('ui.pagination.page_size', 'Items per page')}
          >
            {pageSizeOptions.map((option) => (
              <option key={option} value={option}>
                {t('ui.pagination.items_option', { count: option, defaultValue: `${option} Items` })}
              </option>
            ))}
          </select>
          <svg className="pagination-size-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </label>
      )}

      {lastPage > 1 && (
        <div className="pagination-bar">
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
      )}
    </div>
  );
}
