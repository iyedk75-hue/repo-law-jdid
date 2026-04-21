---
description: "Convert a Laravel Blade template to a React component. Use when: migrating PHP views to React, converting Blade directives to JSX, replacing Alpine.js with React state."
agent: "agent"
argument-hint: "Blade file path or component name to convert"
---

# Blade-to-React Conversion

Convert the given Laravel Blade template into a **React functional component** that preserves the exact same visual design and behavior. The result must be **pixel-faithful** to the original and fully **responsive** (desktop + mobile).

## Source Reference

The original Blade templates live in [php/views/](./php/views/). The target React app lives in [src/](./src/).

---

## Design System — Massar (مسار)

Every converted component must follow these exact visual conventions from the original app:

### Brand & Theming

- **Logo**: "مسار" with a hexagonal cube icon — always top-right in RTL, top-left in LTR
- **Role-based themes**:
  - **Admin (مدرسة السياقة)**: Warm brown/amber gradient backgrounds for auth, beige/cream for dashboard
  - **Candidate (مترشح)**: Blue gradient backgrounds for auth, light blue tints for dashboard
  - **Marketing/Landing**: Warm beige gradient background, large bold Arabic typography
- Apply theme via CSS class on a wrapper: `theme-admin`, `theme-candidate`, `theme-guest`

### Color Palette

- **Primary orange CTA**: `bg-orange-500` / `hover:bg-orange-600` — used for main action buttons (login, submit)
- **Blue accent**: `bg-sky-500` to `bg-blue-600` gradient — sidebar active state, candidate theme
- **Stat cards**: White/cream backgrounds with subtle shadows
- **Glassmorphism cards**: Semi-transparent backgrounds with `backdrop-blur`, subtle borders — used on auth right panels and feature highlight cards
- **Text**: Near-black for headings, slate/gray for secondary text

### Typography

- RTL-first: Arabic text is the primary language, large bold headings (hero section uses very large display font)
- Headings are bold/black weight, body text is regular
- Sub-labels and badges use smaller rounded pill shapes

### Corner Radii

- Cards and panels: `rounded-2xl` to `rounded-3xl` (1.5rem–2rem)
- Buttons: `rounded-full` for pills, `rounded-xl` for form submit buttons
- Input fields: `rounded-xl` with generous padding (h-14 / 56px)
- Sidebar icons: `rounded-xl`

### Shadows & Effects

- Cards: `shadow-lg` or `shadow-xl` with soft spread
- Glassmorphism panels: `bg-white/20 backdrop-blur-lg border border-white/30`
- Hover states: Subtle lift (`hover:-translate-y-1 hover:shadow-xl transition`)

---

## Layout Patterns

### 1. Guest/Auth Layout (Split Panel)

- **Desktop**: Two-column split — form panel (left in RTL) + brand panel (right in RTL)
- **Brand panel**: Gradient background (brown for admin, blue for candidate), logo + locale switcher at top, large heading + description + feature cards
- **Form panel**: White/cream background, role tabs at top (مترشح | مدرسة السياقة), form fields, orange submit button
- **Mobile**: Stack vertically — brand panel on top (condensed), form below

### 2. App Layout (Authenticated)

- **Desktop**: Fixed narrow sidebar (icon-only, ~80px wide) on far-left + main content area
- **Sidebar**: Vertical icon navigation, blue gradient highlight on active item, logo at top, locale switcher + avatar + logout at bottom
- **Mobile**: Bottom tab bar or hamburger menu — sidebar collapses into a mobile-friendly nav
- **Main content**: Scrollable area with generous padding

### 3. Marketing/Landing Layout

- **Desktop**: Top navbar (logo right, nav links + CTAs left in RTL), hero section with large text + gradient feature card, sections below
- **Mobile**: Hamburger menu for nav, stacked hero content, full-width cards

---

## Responsive Requirements

Every component MUST be responsive. Follow these breakpoints:

| Breakpoint | Tailwind Prefix | Behavior |
|---|---|---|
| < 640px | (default) | Mobile: single column, stacked layouts, bottom nav |
| 640px+ | `sm:` | Small tablets: minor adjustments |
| 768px+ | `md:` | Tablets: side-by-side where space allows |
| 1024px+ | `lg:` | Desktop: full split panels, sidebar visible |
| 1280px+ | `xl:` | Large desktop: max-width containers, generous spacing |

### Mobile-specific rules:
- Auth split panel → stacks vertically (brand condensed on top, form below)
- Sidebar → hidden, replaced by bottom tab bar or slide-out drawer
- Dashboard stat cards → 2-column grid on mobile, scroll horizontally if needed
- Large hero text → scale down with `text-3xl md:text-5xl lg:text-7xl`
- Tables → horizontal scroll wrapper or card-based list view on mobile
- Touch targets → minimum 44px height for buttons and interactive elements
- Padding → `px-4` mobile, `px-6 md:px-8 lg:px-12` progressive

---

## Conversion Rules

### 1. Structural Mapping

| Blade Pattern | React Equivalent |
|---|---|
| `@extends('layouts.app')` | Wrap with `<AppLayout>` component |
| `@extends('layouts.guest')` | Wrap with `<GuestLayout>` component |
| `@section('content') ... @endsection` | Return JSX directly from the component |
| `@include('partial')` | Import and render as a React component |
| `@component / <x-*>` | Import and render as a React component |
| `@yield('slot')` | Use `{children}` prop |
| `{{ $variable }}` | `{variable}` in JSX |
| `{!! $html !!}` | Use `dangerouslySetInnerHTML` only if absolutely needed |

### 2. Directives to JSX

| Blade Directive | JSX Equivalent |
|---|---|
| `@if / @elseif / @else` | Ternary `? :` or `&&` |
| `@foreach($items as $item)` | `{items.map(item => ...)}` |
| `@forelse ... @empty` | `{items.length > 0 ? items.map(...) : <EmptyState />}` |
| `@auth / @guest` | Conditional render based on auth context |
| `@csrf` | Remove — handle via API client headers |
| `@method('PUT')` | Remove — use fetch/axios method directly |
| `@error('field')` | Render from form error state |

### 3. Alpine.js → React State

- `x-data="{ open: false }"` → `const [open, setOpen] = useState(false)`
- `x-show="open"` → `{open && <div>...</div>}` or conditional className
- `@click="open = !open"` → `onClick={() => setOpen(!open)}`
- `x-model="value"` → `value={value} onChange={e => setValue(e.target.value)}`
- `x-transition` → CSS transitions or `framer-motion` if complex
- `x-init` → `useEffect(() => { ... }, [])`

### 4. Styling

- **Keep all Tailwind CSS classes exactly as-is** — the design must not change
- Blade `class="{{ condition ? 'active' : '' }}"` → `className={condition ? 'active' : ''}`
- Use `className` instead of `class`
- Inline `style="{{ }}"` → `style={{ camelCase: 'value' }}`
- Custom CSS classes from [php/css/app.css](./php/css/app.css) should be preserved in the React CSS
- Always add responsive classes — never leave a layout desktop-only

### 5. Translations / i18n

- `{{ __('key') }}` → `{t('key')}` using the project's i18n setup
- `{{ __('key', ['param' => $val]) }}` → `{t('key', { param: val })}`
- Preserve RTL/LTR support via `dir` attribute and locale-aware classes
- Locale switcher (العربية / Français) must be present on every layout

### 6. Forms

- Convert `<form method="POST" action="...">` to a React form with `onSubmit` handler
- Replace `@csrf` and `@method` — use API calls with proper HTTP method
- Convert `old('field')` to controlled component state with default values
- Convert `@error` blocks to inline error display from form validation state
- File inputs with Alpine.js preview → `useRef` + `useState` for preview
- Input style: `h-14 rounded-xl` with generous padding, sky-blue focus ring
- Submit buttons: `rounded-full` orange pill with white text

### 7. Routing

- `{{ route('name') }}` → Use React Router paths
- `<a href="...">` → Use `<Link to="...">` from React Router for internal links
- `{{ url()->current() }}` → Use `useLocation()` from React Router

### 8. Auth & Role Patterns

- `@auth` / `@guest` → Check auth context
- Admin vs Candidate role checks → Use auth context with role field
- Theme classes (`theme-admin`, `theme-candidate`) → Apply based on user role from context
- Login page has **tabs** to switch between candidate and admin login modes — each tab changes the right brand panel's gradient and messaging

### 9. Dashboard Patterns

- **Stat cards**: White rounded cards with a bold large number, label above, description below
- **Quick-action section**: List of pill-shaped buttons on the left, CTA button at bottom
- **Feature cards**: Rounded cards with label badge on top, bold title, description text, link at bottom
- **Grid**: `grid-cols-1 md:grid-cols-2 lg:grid-cols-4` for stat cards, responsive

---

## Output Format

For each Blade file, produce:

1. **The React component file** (`.jsx`) with:
   - Proper imports at the top
   - Functional component with hooks
   - All Tailwind classes preserved + responsive classes added
   - Mobile-first approach: base styles for mobile, then `md:` / `lg:` overrides

2. **Sub-components** if the Blade file includes partials — create separate component files

3. **Brief notes** on:
   - Any API endpoints the component will need
   - Any shared state/context dependencies
   - Any missing dependencies to install

## File Naming Convention

| Blade Path | React Path |
|---|---|
| `views/auth/login.blade.php` | `src/pages/auth/Login.jsx` |
| `views/admin/candidates/index.blade.php` | `src/pages/admin/candidates/CandidateList.jsx` |
| `views/admin/dashboard.blade.php` | `src/pages/admin/Dashboard.jsx` |
| `views/components/dropdown.blade.php` | `src/components/ui/Dropdown.jsx` |
| `views/components/locale-switcher.blade.php` | `src/components/ui/LocaleSwitcher.jsx` |
| `views/layouts/app.blade.php` | `src/layouts/AppLayout.jsx` |
| `views/layouts/guest.blade.php` | `src/layouts/GuestLayout.jsx` |
| `views/candidate/dashboard.blade.php` | `src/pages/candidate/Dashboard.jsx` |
| `views/marketing/massar.blade.php` | `src/pages/marketing/Landing.jsx` |

Use **PascalCase** for component files. Group by feature under `pages/` and reusable UI under `components/ui/`.
