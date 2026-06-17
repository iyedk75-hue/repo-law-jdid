# Car Maintenance & Document Reminders — Design

**Date:** 2026-06-17
**Status:** Approved (design)
**Area:** School-admin cars — mileage/maintenance alert + insurance & technical-inspection date reminders, surfaced through the admin notification bell.

## Problem

Cars in the planning agenda ([admin_cars.py](../../../backend/app/routers/admin_cars.py),
`CarsModal` in [planning/Index.jsx](../../../front/src/pages/admin/planning/Index.jsx))
track only name/plate/colour. School admins also need to keep each car serviced and its
papers valid. This adds:
- **Kilometrage** with a "check maintenance" alert every 5000 km.
- **Insurance date** and **technical-inspection date** (visite technique), with a reminder
  in the week before (and while overdue).

All alerts are delivered through the **existing admin notification bell** (the lazy
`ensure_admin_notifications` pass + the once-per-login reminder popup) — no new popup
components.

## Decisions (confirmed)

- **Delivery:** notification bell only (reuse the system already built). The login reminder
  popup already nudges "you have unread notifications".
- **Maintenance:** track mileage + a `maintenance_baseline_km`. Alert when
  `kilometrage − baseline ≥ 5000`. A **"maintenance done"** action resets `baseline =
  kilometrage` and clears the alert, re-arming it for the next +5000.
- **Dates required:** both dates required on **create**; **optional on existing cars**
  (no forced backfill — alerts simply skip cars with empty dates). On update, dates are
  optional but validated if provided.
- **Overdue:** insurance/inspection alerts fire from **7 days before** the date and keep
  firing **while overdue**, until the admin updates the date to a future one.

## Data model — `Car` (additions)

```python
kilometrage: Optional[int] = None            # current mileage (admin-entered)
maintenance_baseline_km: Optional[int] = None  # mileage at last service
insurance_date: Optional[str] = None         # "YYYY-MM-DD"
inspection_date: Optional[str] = None        # "YYYY-MM-DD" (visite technique)
```

No migration needed (all optional; existing cars read as `None`).

## Backend — `admin_cars.py`

### Schemas (`CarCreate` / `CarUpdate`)
- `CarCreate`: add `kilometrage: Optional[int]`, `insurance_date: str`, `inspection_date:
  str` — the two dates are **required** (non-empty, valid `YYYY-MM-DD`, else 422).
- `CarUpdate`: add all four as `Optional` (validated if provided).

### create / update
- On create: validate the two dates; if `kilometrage` is provided, set
  `maintenance_baseline_km = kilometrage`.
- On update: apply provided fields. If `kilometrage` is set for the first time (baseline
  was `None`), set `maintenance_baseline_km = kilometrage`. **If `insurance_date` changes,
  delete the car's existing `car_insurance_due` notifications** (so a stale/overdue alert
  clears and the next cycle re-fires); same for `inspection_date` → `car_inspection_due`.
- Date validation helper rejects malformed strings.

### New endpoint
`POST /cars/{car_id}/maintenance-done` (school-admin, school-scoped):
sets `maintenance_baseline_km = kilometrage` and **deletes the car's
`car_maintenance_due` notifications**. Returns `_car_out`.

### `_car_out`
Add `kilometrage`, `maintenance_baseline_km`, `insurance_date`, `inspection_date`, and a
computed `maintenance_due` = `kilometrage is not None and baseline is not None and
kilometrage - baseline >= 5000`.

## Backend — alerts in `ensure_admin_notifications`

Add a cars pass (scoped to `Car.auto_school_id == sid`, `is_active == True`). For each car,
using the existing `_ensure_row(admin_id, type, ref_id=car_id, meta, title, message)`
(deduped by `(user_id, type, ref_id)` — one alert per car per type):

| Type | Condition | Cleared by |
|------|-----------|-----------|
| `car_maintenance_due` | `kilometrage` & `baseline` set and `kilometrage − baseline ≥ 5000` | `maintenance-done` (deletes it + bumps baseline) |
| `car_insurance_due` | `insurance_date` set and `now ≥ parse(insurance_date) − 7 days` (covers the week-before **and** overdue) | updating `insurance_date` (deletes it) |
| `car_inspection_due` | `inspection_date` set and `now ≥ parse(inspection_date) − 7 days` | updating `inspection_date` (deletes it) |

`meta` carries `car_id`, `car_name`, and `date` (or `km`/`baseline`). French fallback
`title`/`message` stored on the row (consistent with the other notifications); the bell
renders localized text from `type` + `meta`.

Date parsing reuses `parse_exam_dt` from `app.datetime_utils`.

## Frontend — `CarsModal` ([planning/Index.jsx](../../../front/src/pages/admin/planning/Index.jsx))

- Add to the car form: **kilometrage** (number input), **insurance date** (date input),
  **inspection date** (date input). On create the two dates are required (client-side
  guard mirrors the server).
- In the car list row, when `maintenance_due` is true, show a **"تمت الصيانة"**
  (maintenance done) button → `POST /cars/{id}/maintenance-done` → reload.
- **Modify (edit) button:** each car row keeps its **تعديل** edit action; the edit form
  now pre-fills and lets the admin update all new fields (kilometrage, insurance date,
  inspection date) in addition to name/plate/colour. On edit the dates are optional
  (only required when creating a brand-new car).

## Frontend — bell rendering

`displayOf` in the topbar already localizes by `ui.admin_notifications.<type>`. Add the
three new types so they render AR/FR with `{{name}}` / `{{date}}` / `{{km}}` interpolation.
No other bell change; the login reminder popup already covers the popup nudge.

## i18n

- `ui.admin_planning.*`: `car_kilometrage`, `car_insurance_date`, `car_inspection_date`,
  `car_maintenance_done`, and a "maintenance due" hint.
- `ui.admin_notifications.*`: `car_maintenance_due`, `car_insurance_due`,
  `car_inspection_due` (each `title` + `message`), AR primary, FR mirrored.

## Testing (mirrors `test_admin_notifications.py` / `test_exam_followups.py`)

Backend:
- `car_maintenance_due` fires when `km − baseline ≥ 5000`; not below; deduped on re-run.
- `maintenance-done` bumps baseline to current km and removes the alert; a later +5000
  re-fires.
- `car_insurance_due` fires within 7 days before AND while overdue; not earlier; deduped.
- updating `insurance_date` removes the old alert; the new date re-fires when in-window.
- `car_inspection_due` analogous.
- create requires both dates (422 when missing); update allows partial edits without dates.
- school-scoping: another school's car never alerts this admin.

Frontend: `npm run build` passes; live check of the form fields, a +5000 maintenance
alert in the bell, the "maintenance done" reset, and an insurance reminder.

## Out of scope

- No cron (lazy ensure-pass on bell open, as established).
- No per-day notification flooding — one bell item per car per cycle; the login reminder
  re-nudges each new session/day.
- No changes to candidate/super-admin notifications or the driving-session agenda.
- No mileage history log (only current mileage + baseline).
