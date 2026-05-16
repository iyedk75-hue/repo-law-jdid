import { Search } from 'lucide-react';

export default function AdminSearchField({
  name = 'q',
  value,
  defaultValue = '',
  placeholder = '',
  submitLabel = 'Search',
  autoComplete = 'off',
  onChange,
}) {
  return (
    <div className="admin-search-shell">
      <div className="admin-search-field">
        <Search aria-hidden="true" className="admin-search-icon" strokeWidth={2.2} />
        <input
          type="text"
          name={name}
          value={value}
          defaultValue={value === undefined ? defaultValue : undefined}
          placeholder={placeholder}
          autoComplete={autoComplete}
          onChange={onChange}
        />
        <span aria-hidden="true" className="admin-search-underline" />
      </div>
      <button type="submit" className="sr-only">{submitLabel}</button>
    </div>
  );
}
