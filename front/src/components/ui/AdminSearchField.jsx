import { Search } from 'lucide-react';

export default function AdminSearchField({
  name = 'q',
  defaultValue = '',
  placeholder = '',
  submitLabel = 'Search',
  autoComplete = 'off',
}) {
  return (
    <div className="admin-search-shell">
      <div className="admin-search-field">
        <Search aria-hidden="true" className="admin-search-icon" strokeWidth={2.2} />
        <input
          type="text"
          name={name}
          defaultValue={defaultValue}
          placeholder={placeholder}
          autoComplete={autoComplete}
        />
        <span aria-hidden="true" className="admin-search-underline" />
      </div>
      <button type="submit" className="sr-only">{submitLabel}</button>
    </div>
  );
}
