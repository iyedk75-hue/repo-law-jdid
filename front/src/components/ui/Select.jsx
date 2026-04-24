import { useEffect, useId, useMemo, useRef, useState } from 'react';

function normalizeOption(option) {
  return {
    ...option,
    value: String(option.value ?? ''),
    label: option.label ?? '',
    buttonLabel: option.buttonLabel ?? option.label ?? '',
    description: option.description ?? '',
  };
}

export default function Select({
  id,
  name,
  value,
  defaultValue,
  options = [],
  onChange,
  placeholder = '',
  ariaLabel,
  disabled = false,
  className = '',
  variant = 'form',
  menuClassName = '',
  required = false,
}) {
  const generatedId = useId();
  const selectId = id || `select-${generatedId}`;
  const shellRef = useRef(null);
  const buttonRef = useRef(null);
  const listboxId = `${selectId}-listbox`;
  const isControlled = value !== undefined;
  const normalizedOptions = useMemo(() => options.map(normalizeOption), [options]);
  const [uncontrolledValue, setUncontrolledValue] = useState(() => String(defaultValue !== undefined ? (defaultValue ?? '') : (options[0]?.value ?? '')));
  const currentValue = isControlled ? String(value ?? '') : uncontrolledValue;
  const [open, setOpen] = useState(false);
  const selectedIndex = normalizedOptions.findIndex((option) => option.value === currentValue);
  const [highlightedIndex, setHighlightedIndex] = useState(selectedIndex >= 0 ? selectedIndex : 0);
  const effectiveHighlightedIndex = highlightedIndex >= 0 ? highlightedIndex : (selectedIndex >= 0 ? selectedIndex : 0);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (!shellRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleWindowBlur = () => setOpen(false);

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [open]);

  const selectedOption = normalizedOptions.find((option) => option.value === currentValue)
    ?? normalizedOptions[0]
    ?? { value: '', label: placeholder };

  const updateValue = (nextOption) => {
    if (!isControlled) setUncontrolledValue(nextOption.value);
    onChange?.(nextOption.value, nextOption, { form: shellRef.current?.closest('form') });
    setOpen(false);
    buttonRef.current?.focus();
  };

  const moveHighlight = (direction) => {
    if (normalizedOptions.length === 0) return;
    setHighlightedIndex((prev) => {
      if (prev < 0) return 0;
      return (prev + direction + normalizedOptions.length) % normalizedOptions.length;
    });
  };

  const handleKeyDown = (event) => {
    if (disabled) return;

    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
      setOpen(true);
      return;
    }

    if (!open) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveHighlight(1);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveHighlight(-1);
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const highlightedOption = normalizedOptions[effectiveHighlightedIndex];
      if (highlightedOption) updateValue(highlightedOption);
    }
  };

  return (
    <div
      ref={shellRef}
      className={`select-shell select-shell-${variant} ${open ? 'select-shell-open' : ''} ${disabled ? 'select-shell-disabled' : ''} ${className}`.trim()}
      onKeyDown={handleKeyDown}
    >
      {name ? <input type="hidden" name={name} value={currentValue} required={required} /> : null}
      <button
        ref={buttonRef}
        id={selectId}
        type="button"
        className="select-control"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (!open) setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
          setOpen((prev) => !prev);
        }}
      >
        <span className={`select-value ${selectedOption.value === '' ? 'select-value-placeholder' : ''}`}>
          {selectedOption.buttonLabel || selectedOption.label || placeholder}
        </span>
        <span className="select-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>

      {open && normalizedOptions.length > 0 ? (
        <div className={`select-menu-wrap ${menuClassName}`.trim()}>
          <ul id={listboxId} className="select-menu" role="listbox" aria-labelledby={selectId}>
            {normalizedOptions.map((option, index) => {
              const isSelected = option.value === currentValue;
              const isHighlighted = index === effectiveHighlightedIndex;
              return (
                <li key={`${selectId}-${option.value}-${index}`} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`select-option ${isSelected ? 'select-option-selected' : ''} ${isHighlighted ? 'select-option-highlighted' : ''}`.trim()}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => updateValue(option)}
                  >
                    <span className="select-option-main">
                      <span className="select-option-label">{option.label}</span>
                      {option.description ? <span className="select-option-description">{option.description}</span> : null}
                    </span>
                    {isSelected ? (
                      <span className="select-option-check" aria-hidden="true">
                        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m4.5 10 3.2 3.2 7.8-7.8" />
                        </svg>
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
