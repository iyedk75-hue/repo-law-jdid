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
import Select from '@/components/ui/Select';

function buildPages(page, lastPage) {
  if (lastPage <= 3) {
    return Array.from({ length: lastPage }, (_, i) => i + 1);
  }

  if (page <= 2) {
    return [1, 2, '...', lastPage];
  }

  if (page >= lastPage - 1) {
    return [1, '...', lastPage - 1, lastPage];
  }

  return [1, page, '...', lastPage];
}

export default function Pagination({
  page,
  lastPage,
  onPageChange,
  pageSize,
  pageSizeOptions = [5, 10, 20, 50],
  onPageSizeChange,
  className = '',
}) {
  const { t } = useTranslation();
  const safeLastPage = Number.isFinite(lastPage) && lastPage > 0 ? lastPage : 1;
  const safePage = Number.isFinite(page) && page > 0 ? Math.min(page, safeLastPage) : 1;
  const safePageSize = Number.isFinite(pageSize) && pageSize > 0
    ? pageSize
    : (pageSizeOptions[0] ?? 10);
  const pages = buildPages(safePage, safeLastPage);

  return (
    <div className={`pagination-shell ${className}`}>
      <Select
        variant="pagination"
        value={safePageSize}
        onChange={(nextValue) => onPageSizeChange?.(Number(nextValue))}
        ariaLabel={t('ui.pagination.page_size', 'Items per page')}
        options={pageSizeOptions.map((option) => ({
          value: option,
          label: String(option),
          buttonLabel: t('ui.pagination.items_option', { count: option, defaultValue: `${option} Items` }),
        }))}
      />

      <div className="pagination-bar">
        <button
          className="pagination-nav"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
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
              ? <span key={`ellipsis-${i}`} className="pagination-ellipsis">...</span>
              : (
                <button
                  key={p}
                  className={`pagination-btn${p === safePage ? ' pagination-btn-active' : ''}`}
                  onClick={() => onPageChange(p)}
                  aria-current={p === safePage ? 'page' : undefined}
                >
                  {p}
                </button>
              )
          )}
        </div>

        <button
          className="pagination-nav"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= safeLastPage}
          aria-label="Next"
        >
          <span>{t('ui.pagination.next', 'Next')}</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      </div>
    </div>
  );
}
