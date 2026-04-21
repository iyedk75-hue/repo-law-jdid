const ISO_DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_WITH_TIME_RE = /^\d{4}-\d{2}-\d{2}T/;
const HAS_TZ_RE = /(Z|[+-]\d{2}:\d{2})$/i;

function isValidDate(date) {
  return date instanceof Date && !Number.isNaN(date.getTime());
}

export function parseApiDate(value) {
  if (!value || typeof value !== 'string') return null;
  const raw = value.trim();
  if (!raw) return null;

  let date;
  if (ISO_DATE_ONLY_RE.test(raw)) {
    date = new Date(`${raw}T12:00:00`);
  } else if (ISO_WITH_TIME_RE.test(raw) && !HAS_TZ_RE.test(raw)) {
    date = new Date(`${raw}Z`);
  } else {
    date = new Date(raw);
  }

  return isValidDate(date) ? date : null;
}

export function hasExplicitTime(value) {
  return typeof value === 'string' && /\d{2}:\d{2}/.test(value);
}
