// Brand chart palette — reuses Massar's existing colors (no new palette).
export const CHART = {
  c1: '#00175c', // primary (deep blue)
  c2: '#9d4300', // secondary (burnt orange)
  c3: '#0e7490', // teal
  c4: '#d97706', // amber
  c5: '#475569', // slate
  success: '#1f7a4d',
  danger: '#ba1a1a',
  muted: '#94a3b8',
  grid: '#e7e5e4', // stone-200, matches admin-pro warm theme
};

// CSS-variable mirror of the palette. Same brand colors in light mode, but the
// variables are lightened in dark mode (see index.css) so series stay legible on
// the dark surface. Use these for anything rendered *inside* a chart card.
export const CHART_VAR = {
  c1: 'var(--chart-c1)',
  c2: 'var(--chart-c2)',
  c3: 'var(--chart-c3)',
  c4: 'var(--chart-c4)',
  success: 'var(--chart-success)',
  danger: 'var(--chart-danger)',
  muted: 'var(--chart-muted)',
  grid: 'var(--chart-grid)',
  axis: 'var(--chart-axis)',
};

// Exam-outcome colors, aligned to the rest of the app's status colors.
export const OUTCOME_COLORS = {
  scheduled: CHART.c1,
  passed: CHART.success,
  failed: CHART.danger,
  cancelled: CHART.muted,
};

// Dark-aware variant of OUTCOME_COLORS for on-card charts.
export const OUTCOME_VAR = {
  scheduled: CHART_VAR.c1,
  passed: CHART_VAR.success,
  failed: CHART_VAR.danger,
  cancelled: CHART_VAR.muted,
};

// 4-stop value ramp (0–1) reused by bars/progress.
export function valueRampColor(v) {
  if (v >= 0.8) return CHART.c1;
  if (v >= 0.6) return CHART.c4;
  if (v >= 0.4) return CHART.c2;
  return CHART.danger;
}
