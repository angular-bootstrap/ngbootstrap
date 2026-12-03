# Angular Scheduler

`NgbSchedulerComponent` is an application-owned, read-only scheduling surface.
Enable a mutation handler when the application is ready to persist edits.

## Day, week and agenda views

The following example demonstrates local event binding and date navigation.
Import `NgbSchedulerComponent` from `@angular-bootstrap/ngbootstrap` in your Angular application. Load the usual Bootstrap and ngbootstrap theme styles.

```ts
import { NgbSchedulerComponent, NgbSchedulerEvent } from '@angular-bootstrap/ngbootstrap';
// Add NgbSchedulerComponent to a standalone component's imports.
date = '2026-12-01';
events: NgbSchedulerEvent[] = [
  { id: 'inspection-1', title: 'Equipment inspection',
    start: '2026-12-01T15:00:00Z', end: '2026-12-01T16:00:00Z' },
  { id: 'service-window', title: 'Service window', allDay: true,
    start: '2026-12-02', end: '2026-12-04' },
];
```

```html
<ngb-scheduler [(date)]="date" view="week" timeZone="America/Chicago"
  [events]="events" label="Service appointments"
  (eventActivate)="showDetails($event)" (slotSelect)="reviewSlot($event)" />
```

Day and week use a proportional civil-time grid with separate columns for overlapping
events. Visible hours default to 08:00–18:00; the footer toggles a full day without
reloading data. All-day events have a separate row controlled by `showAllDay`. Agenda shows a date-grouped list. Events spanning dates appear on each
affected day. All-day events precede timed events. Empty dates remain visible.

## Date and timezone rules

- `date` is a required `YYYY-MM-DD` civil date. Supplying it explicitly keeps initial rendering deterministic.
- Timed events use ISO timestamps with `Z` or an explicit offset. The display timezone is an IANA name, default `UTC`.
- All-day events use date-only strings. Every event and visible-range end is exclusive.
- `slotSelect` returns `{ date, time, timeZone }`. It does not convert ambiguous/repeated or nonexistent DST times to an instant. Applications must resolve and validate those values before creating bookings.
- Display labels use `locale`, default `en-US`. Set `weekStartsOn` explicitly (0 Sunday through 6 Saturday).
- Do not mutate event arrays in place. Replace them when application state changes. Duplicate IDs, invalid dates and nonpositive durations produce a visible error without partial data.

## Remote binding

Supply `dataSource: NgbSchedulerDataSource` instead of `events`. The function
receives a copied `{ start, end, view, timeZone }` range and an `AbortSignal`.
Return a promise containing the events intersecting that civil date range.
Application code translates civil boundaries to backend instants and handles
credentials/authorization. Return at most 10,000 records per visible range.

The Scheduler cancels prior requests when its inputs/range change or it is destroyed,
ignores stale completions, and shows loading/error/retry states. Remote requests
start after browser rendering; SSR shows a deterministic loading state. There is
no built-in HTTP client, cache, polling or persistence.

## API reference

| Input | Default | Purpose |
| --- | --- | --- |
| `date` | Required | Selected civil date; supports `dateChange` two-way binding. |
| `view` | `week` | `day`, `multi-day`, `week`, `work-week` or `agenda`; supports `viewChange`. |
| `events` | `[]` | Immutable local event array. Ignored when a datasource is supplied. |
| `dataSource` | None | Application-owned asynchronous range loader. |
| `timeZone` | `UTC` | IANA display timezone. |
| `locale` | `en-US` | Date/time formatting locale. |
| `weekStartsOn` | `1` | First weekday for week view. |
| `label` | `Schedule` | Accessible section name. |
| `startHour`, `endHour` | `8`, `18` | Civil slot picker boundaries, integer hours 0–24. Events outside them remain visible. |
| `slotMinutes` | `60` | Picker interval: 15, 30 or 60. |

| Output | Payload | Contract |
| --- | --- | --- |
| `dateChange` | `string` | User-selected date; no mutation of the input property. |
| `viewChange` | `NgbSchedulerView` | User-selected view. |
| `rangeChange` | `NgbSchedulerRange` | Initial/changed range, once per distinct range; use this or the datasource for fetching, not both. |
| `eventActivate` | `NgbSchedulerEvent` | Activated event; applications own details/editing. |
| `slotSelect` | `NgbSchedulerSlot` | Single civil time selection, not a reservation. |

Public actions: `navigate(-1 | 1)`, `today()`, `chooseDate(date)`, `chooseView(view)`
and `refresh()` (reload the current range). `selectSlot(date, time)` is used by
rendered slot buttons. Treat other view-model fields as rendering details.

## Keyboard and accessibility

Tab/Shift+Tab follows native controls. Enter/Space activates event buttons and
slot choices; native select and date-input behavior is preserved. Empty time slots are named native buttons. Selected slots expose `aria-pressed`; loading
and selection use status messages, failures use an alert. Day and agenda sections
contain headings and lists. No ARIA grid roles or full APG arrow-key claims are made.
Opt-in preview and default editing use native modal dialogs and restore focus. Caller-owned external details/editors must manage their own focus, names and validation. Manual screen-reader review
has not been performed; this is not a compliance certification.

## Remaining foundation work

Time-grid slots and timed events share roving focus; Agenda and all-day controls retain native navigation.
Choose a built-in calendar view or a custom layout. Use the optional PDF agenda exporter for a portable report of loaded events.

Time-grid limitations: events that run backwards across a DST fold are available in an exception disclosure rather than misleading geometry. Events below 24px displayed height appear in a dated overflow list with full-size actions. F2 connects slots to timed events; Up/Down and Home/End navigate visible timed events within a day.

## Multi-Day and Work Week

Use `view="multi-day"` with `multiDayCount` (1–14, default 3) for consecutive days starting on the selected date. Navigation advances by that count. Work Week aligns with `weekStartsOn`, queries a full seven-day range and shows only `workDays` (default `[1,2,3,4,5]`; Sunday is 0). Workdays must be unique and nonempty. Week navigation always advances seven days. The toolbar exposes native view buttons with `aria-pressed`; Enter and Space activate them.

## Current-time indicator

`showCurrentTime` defaults to true. A named line shows the current civil time in the display timezone on the visible current date, inside visible hours. Agenda omits it. The browser updates it every 30 seconds without fetching data or announcing every tick. It starts after rendering, preserving deterministic SSR markup; disabling or destroying the component clears the timer. A uniform civil-time line cannot distinguish repeated clock positions in a DST fold.

## All-day spans

Time-grid views pack each all-day event into a continuous bar across consecutive visible dates. Overlapping spans occupy separate rows. Exclusive ends do not occupy the following date. Events spanning hidden Work Week dates are split into segments; continuation indicators identify clipped ends. Every segment activates the original event. Agenda continues to list events on each affected date. maxAllDayRows bounds visible rows; excess events remain available in dated overflow lists.

## Range selection

Set `selectionMode="range"` to select continuous civil-time ranges in time-grid views. The default `single` mode preserves `slotSelect`. `slotRangeSelect` emits `NgbSchedulerSlotRange` with inclusive `start` and exclusive `end`; midnight ends roll to the next date. It emits null when Escape clears selection or view/configuration changes reset it.

Drag from an empty slot and release to commit once. Shift+click extends from the previous anchor. Arrow keys move between times and visible days; Home/End move to the first/last time. Hold Shift to extend, or Enter/Space to select one slot. Escape or pointer cancellation during a drag restores the prior range without emitting a replacement. Selection does not fetch data.

Ranges are not reservations. Applications validate conflicts, hidden days, off-hours and DST ambiguity before booking. All times between endpoints are included. Agenda and all-day range selection remain unsupported. Dragging near viewport edges scrolls only the schedule at a bounded rate; release, cancellation, lost capture and destruction stop scrolling. Range-mode touch slots reserve dragging for selection; scroll using the surrounding area. Single-slot click/keyboard actions also emit `slotSelect`; dragging emits only `slotRangeSelect`.

## Time-axis configuration

Optional `startTime`/`endTime` accept HH:mm and override `startHour`/`endHour` independently. Only the exclusive end accepts 24:00. `slotDuration` overrides legacy `slotMinutes`; `slotDivisions` (default 1) divides the major interval into whole-minute choices. The final partial slot is clipped to the visible end, including range-selection output. Major boundaries use solid lines and subdivisions dotted lines.

`pixelsPerMinute` (0.5–4, default 1.5) changes density without changing event times. Duration must be a positive integer up to 1440 and divide evenly by subdivisions; at most 288 slots are allowed per visible day. A full-day toggle can be rejected if it would exceed this bound. Reversed/overnight axes are unsupported. Existing defaults and 15/30/60-minute legacy intervals remain unchanged. Valid presentation-only changes reuse loaded events instead of fetching again.

Presentation-only axis updates preserve the viewport's time coordinate and horizontal scroll where possible. If a focused slot disappears, focus moves to the nearest remaining slot on that date after rendering; unrelated controls retain focus. Scroll is clamped to the new viewport bounds. Use scrollTime to choose an initial scroll target.

## Configured views and per-view overrides

`views` accepts an ordered, nonempty array of unique view names or `NgbSchedulerViewConfig` objects. Omit it to retain all five built-in views. Each object has `type`, an optional nonempty `label`, and optional `NgbSchedulerViewOptions`. If the active view is absent, the first configured view becomes active and emits `viewChange`; bind `[(view)]` to synchronize application state. Attempts to select a disabled view are ignored.

Explicit per-view values override global inputs; undefined inherits. False remains false. Time-grid views support startTime/endTime, slotDuration/slotDivisions, pixelsPerMinute, showAllDay and showCurrentTime. Week/Work Week also support weekStartsOn, Multi-Day supports multiDayCount, and Work Week supports workDays. Agenda supports hiddenDays and highlightOngoingEvents; other overrides are unsupported. Unknown/unsupported options, duplicate views, blank labels and invalid values are rejected visibly, including options on inactive views. An empty workDays array is invalid, not an inheritance request. hiddenDays is supported as described below.

Valid label/order/presentation-only updates reuse loaded events; a changed active view or visible date range requests data once. Input echo after viewChange does not duplicate that request. Changing views does not mutate global settings or event data.

## Hidden days and initial scrolling

`hiddenDays` defaults to []. Use unique weekday numbers (0 Sunday–6 Saturday), leaving at least one weekday. Multi-Day, Week, Work Week and Agenda filter displayed dates without reducing the datasource range. Work Week also applies workDays; a range with no remaining dates displays an empty state. Day ignores global hiddenDays and rejects a Day-specific override. A per-view empty array restores days permitted by that view. All-day spans split across hidden gaps.

`scrollTime` optionally sets an HH:mm target (00:00–23:59) for time-grid views. It applies after browser rendering on initial display, date/view changes or target changes. Scroll is clamped to viewport bounds without moving focus. Local data updates and same-range remote reloads retain manual scroll; density/hour changes preserve time coordinates. Agenda ignores the global target and rejects a scrollTime override.

## Ongoing events and business hours

Both features are opt-in. Set `highlightOngoingEvents` to add a themed border and visible/accessibly named “In progress” label in all current views, including Agenda and all-day spans. Timed events use start <= current instant < end. All-day events use exclusive civil dates in the display timezone. One shared browser-only 30-second clock serves highlighting and the independent current-time marker; it does not refetch data or announce each tick. No server timer or server-current-time-dependent initial markup is introduced.

Set `showBusinessHours` to shade non-business regions in time-grid views. `businessStartTime` (09:00), `businessEndTime` (17:00) and `businessDays` ([1,2,3,4,5]) define the interval independently from visible hours and Work Week filtering. Empty businessDays shades all dates. End may be 24:00; overnight/reversed intervals are rejected. Per-view overrides are supported for time grids. Shading uses shared library tokens and a pattern plus explanatory text; it does not disable slots, remove events or enforce booking rules. Agenda has no shading.

## Dense schedules and keyboard access

`maxEventColumns` and `maxAllDayRows` default to 3 and accept integers 1–10, including per-view time-grid overrides. Timed placements beyond the overlap-column limit, shorter than 24px, or beyond 100 visible cards per day move into a dated More events list. All-day overflow is included for each affected visible date. The inline list renders ten full-size (at least 44px high) event actions per page; activation emits the original record. Time geometry is never inflated to imply a longer event. Date columns maintain at least 24px per configured overlap column, using internal horizontal scrolling when needed.

F2 on a slot focuses the first visible event ending after that slot (or the last event); if no visible cards exist, it opens that day's overflow when present. On a timed event, Up/Down and Home/End navigate the day's visible cards. Escape/F2 returns to the slot containing its displayed start. Overflow Close/Escape restores the opener; pagination focuses its first event. All-day and Agenda remain native Tab navigation. These are native buttons/regions, not a complete APG grid; one roving Tab entry covers slots and timed events. Left/Right moves to the nearest-time event in the adjacent visible day (or a matching slot when none exists), respecting RTL. Arrows stop at the current range boundary. All-day and Agenda remain native Tab sequences.

### Roving focus and drag scrolling

Pointer focus and keyboard movement update the time grid’s single Tab entry. F2 switches from slots to events; Escape/F2 on an event returns to its time slot. Removing a focused item recovers to a valid slot; remote reload recovery does not steal focus from another control. This is a native-button keyboard model, not a full APG grid-role claim.

Range dragging scrolls horizontally/vertically within 40px of a viewport edge, up to 16px per 40ms tick (400px/second), bounded by browser scroll limits. It pauses outside the viewport or away from edges. Escape restores the prior selection, and pointer release emits one final range. This does not implement event move/resize.

## Resource grouping

Set `resources` to ordered `NgbSchedulerResource` definitions and `grouping` to `{ resources: ['staff', 'room'], orientation: 'horizontal' }`. Each definition has a stable `key`, visible `label` and `items` with unique string `id`, `label` and optional six-digit hex `color`. Assign event resources using arrays: `resources: { staff: ['maya', 'owen'], room: ['north'] }`.

Dimensions follow grouping order; the last dimension varies fastest. Every configured combination is retained, including empty lanes. Missing or unknown assignments appear in an explicit fallback lane, represented by `null` in selection context. Multiple IDs produce multiple appearances of the same original event; clicking any appearance emits one `eventActivate` with the original identity. `slotSelect` and both endpoints of `slotRangeSelect` include `resources` for their lane.

Horizontal grouping displays named sections side by side; vertical grouping stacks them. Day, Multi-Day, Week, Work Week and Agenda are supported. Each section has its own scrolling and keyboard entry point; arrow navigation and drag selection remain within that resource lane. Resource pages render four lanes at a time and grouping rejects products above 100 combinations. Filter definitions in the application before rendering larger sets. Do not use colors as the only resource labels.

A datasource is called once for the parent range. Changing resource definitions, grouping order or orientation reuses the loaded events. Applications own complete range data, capacity/conflict checks, authorization and persistence. Resource changes are not bookings. UTC timed/all-day moves can target visible resource lanes; synchronized lane scrolling and automatic resource-page switching are not supported. The default reactive editor preserves resource assignments. `showToolbar=false` supports an externally controlled Scheduler; the default remains true.


## Event preview

Set `[showEventPreview]="true"` to open a native modal details dialog when an event is activated. It shows full localized dates/times, the display timezone, optional plain-text `description` and resource names. All-day dates retain their exclusive-end convention. `eventActivate` still emits once with the original event. Grouped schedules open one parent-owned dialog.

`openEventPreview(event)` opens a currently loaded event by ID without emitting activation; unknown IDs are ignored. `closeEventPreview()` dismisses the dialog. Native Tab containment and Escape work in supported browsers; closing returns focus to the originating control or a stable Scheduler fallback. Date/data changes dismiss stale details. Preview is disabled by default and does not mutate data. Supplying a mutationHandler enables the Edit/Delete actions described below. No dialog is opened during SSR.

## Reactive editing and persistence

Provide `mutationHandler: NgbSchedulerMutationHandler` to enable Edit/Delete from event preview. Also supply `createEvent: NgbSchedulerEventFactory` to show New appointment. The factory receives the displayed civil date and must return an unused application-owned ID plus valid initial dates. `editEvent(event, 'update' | 'delete')` opens the same default workflow for a loaded event. Existing read-only behavior remains the default.

Deletion always uses the confirmed original, not edited draft fields. Policy and handler callbacks receive separate snapshots; changes to the caller request while saving do not alter the captured action. A returned create ID must not collide with a loaded event; a rejected result requires reconciliation with the server before retrying.

The handler receives a detached `NgbSchedulerMutation` with `kind`, `event` and (for update/delete) `original`, plus an AbortSignal. Return the saved event for create/update; an update must retain its ID. For delete, resolve without a value. After validated success, `mutationComplete` emits the result. Update your bound events or remote cache from that output; the library does not mutate the input collection or implicitly reload your datasource. Enforce authorization, unique IDs, version/conflict checks and idempotency on the backend.

The built-in editor uses reactive forms. Title, start and end are required; end must follow start. Timed datetime fields use **UTC**, independently of the calendar's display timezone. All-day dates keep an exclusive end. Descriptions are plain text. Existing resource assignments are preserved in the form. Use the Move or resize draft controls below to change resource assignments. Custom form factories and field templates are described below. Civil-time/DST-aware editing is a later checkpoint.

`editPolicy` returns null to permit an action or a user-facing rejection reason. It is checked on opening and submission. If the loaded original changed since editing began, submission is rejected and the application should reopen the draft against fresh data. These client checks do not replace server policy or concurrency checks.

Pending requests block duplicate submissions and dismissal. Errors retain the draft and allow retry; Cancel/Escape while idle discard only the draft. Delete requires Confirm delete. Destruction aborts the signal and ignores late completion, but cannot guarantee that a server operation was rolled back. Handle uncertain outcomes and retries with idempotency keys in your integration. Closing restores focus to the originating control or a stable fallback. Custom/external forms share the mutation pipeline described below. UTC move/resize drafts use the same persistence pipeline.


## Custom and external forms

`editorFormFactory` returns a new `NgbSchedulerEditorForm` with title, description, allDay, start and end controls. Initialize timed controls with UTC values without Z and all-day controls with civil dates. Add synchronous or asynchronous validators; invalid or pending forms cannot submit. An invalid factory fails closed with an error. `editorFieldsTemplate` receives `NgbSchedulerEditorContext`: the implicit form, event and kind. Render fields, labels and error associations inside the supplied form; do not nest a form or recreate the library's save/cancel controls. Domain metadata and additional fields are not automatically persisted.

For an application-owned external form, set `editMode="external"`. This suppresses default editor buttons and automatic previews from the mutation handler; explicitly setting showEventPreview can still show details. Use eventActivate to select a draft and `submitMutation(request)` to save. Requests share validation, policy, identity and stale-original guards with default editing. The method returns the validated mutation or null, emits mutationComplete once on success, and exposes errors through editError. Bind controls to mutationPending() to prevent overlapping submissions. Default and external submissions cannot run together.

External deletion requires application confirmation followed by `submitMutation(request, true)`. Supply the original snapshot for update/delete. The form owns drafts, cancellation, labels, announcements and focus restoration. Update your bound events/cache through mutationComplete; do not apply the same successful result twice. Component destruction aborts the outstanding signal and ignores late completions, but server idempotency and cancellation semantics remain application responsibilities.


### Move and resize preview

Set `eventTransformEnabled` and `mutationHandler` to enable timed-event movement in time-grid views using the display timezone. Dragging between visible day columns snaps to the active slot interval; viewport edges auto-scroll; the top edge changes the start and the bottom edge changes the exclusive end. A resize must retain a positive duration. Event preview also offers Move or resize with labeled step buttons for keyboard/touch users. Apply change submits one update through the shared policy/stale-original pipeline; Cancel change or Escape discards an idle draft. Failed saves retain the draft for retry. Applications still update their events from mutationComplete.

A dashed Proposed overlay previews the draft without changing the original card. Exact ISO timestamps appear below the calendar. Grouped and ungrouped saves announce success; idle cancellation announces that the draft was discarded. Focus returns to the saved event or a stable Scheduler control if it leaves the visible range. Previous/next visible-day controls skip hidden dates. Release outside the time grid cancels the draft. Timed and all-day gestures can target currently rendered resource lanes. A cross-lane move replaces the source assignment and preserves other selected IDs; resizing cannot change lanes. Automatic resource-page switching and timed/all-day conversion remain unsupported.


### All-day dates and resource reassignment

With eventTransformEnabled, the parent Scheduler's Move or resize action also supports all-day events and grouped views in UTC. All-day controls use one-calendar-day increments, retain date-only strings and exclusive ends, and require at least one day. All-day bars move in whole dates and resize at either edge; timed gestures snap to slots.

Configured resource dimensions render labeled checkboxes in the draft controls. Each dimension accepts multiple IDs; clearing all choices leaves it unassigned. Unlisted IDs and untouched dimensions are preserved. setTransformResource rejects unknown choices, and equivalent assignment orders do not trigger saves. A resource-only change still uses the shared policy and mutation handler; apply the single mutationComplete result to the bound data. In grouped mode, child lanes only report activation; the parent owns the draft and request. Applications enforce authorization, capacity and concurrency on the server. Cross-lane pointer drops use the same parent-owned pipeline. A drop onto an unassigned lane removes the source assignment while preserving other selected IDs. Unknown existing IDs are preserved. Only visible lanes are targets; scrolling within the target viewport is supported, but outer-page/resource-page navigation remains application/user-owned.

### Timezone-aware editing (preview)

Timed events remain exact explicit-offset instants. `timeZone` on the Scheduler controls display; `editorTimeZone` defaults to UTC. An event's optional `timeZone` takes precedence for editing. Custom form start/end fields are local ISO fields in that editing zone; external forms own conversion. Existing forms remain UTC unless an editing/event zone is supplied.

`ngbSchedulerLocalTime(instant, zone)` projects an instant. `ngbSchedulerResolveTime(local, zone)` returns `unique`, `gap` or `fold` with sorted candidate instants. `ngbSchedulerInstant(local, zone, choice)` rejects gaps and defaults to rejecting folds; explicitly choose `earlier` or `later` for a repeated time. The default editor preserves unchanged original occurrences, and requires choices for changed ambiguous fields. All-day dates retain exclusive civil ends and do not undergo instant conversion.

Resolution is bounded to years 2000–2100 and whole-minute UTC offsets, based on the host Intl timezone database. No new runtime dependency is required. Update browser/server timezone data and enforce business rules on the server. Series retain wall-clock intent and require explicit gap/fold policies as described below. Dragging resolves the changed endpoint in the display timezone. Moves preserve elapsed duration and resizes preserve the opposite endpoint. Missing or repeated target times are rejected. Use the editor to choose a specific occurrence during a repeated hour. All-day moves use calendar dates with exclusive ends.

### Recurring series (preview)

Keep `NgbSchedulerSeries` definitions separate from `NgbSchedulerEvent` occurrences. Bind `ngbSchedulerExpandSeries(series, range)` results to `events`, or expand on your server and return events through `dataSource`; never expand server results twice. `NgbSchedulerRecurrenceEditorComponent` authors a typed rule and emits `ruleChange` only when Apply rule validates. The application owns explicit series save/delete, confirmations and atomic persistence.

Rules support daily, weekly weekday sets, monthly/yearly anchor dates or ordinal weekdays, interval, count or inclusive local until. Interval weeks begin Monday; yearly rules use the anchor month. Invalid month dates are skipped. Count includes matching civil candidates, even cancelled occurrences or explicitly skipped DST gaps. Rules are JSON contracts, not RFC5545 strings. No-end rules still require a bounded query.

Series start/end retain local wall-clock intent and a named timezone. Gap policy is skip/reject and fold policy earlier/later/reject. Duration is a positive civil interval up to 366 days; exact duration may change across DST. All-day dates retain exclusive civil ends. This uses the documented timezone resolver scope and runtime timezone database.

Generated `recurrence` metadata stores series ID and canonical original local start. `ngbSchedulerSetException(series, originalStart, editedEvent)` returns a new series with a replacement; omit the event to cancel one occurrence. Use the generated originalStart unchanged. Moved replacements keep their original ID and are included in the query covering the new dates. Editing a series preserves exceptions; if a changed rule invalidates them, expansion throws until you reconcile or explicitly reset them.

Limits: 50 series/query, 366 query days, 512 results, 100,000 scanned days and 1,000 exceptions/series. Limits throw rather than silently truncate. Larger histories belong in a server datasource. Default appointment editing operates on one generated event; map its save/delete to an exception in your handler. Opt into Entire series in the default editor using the series persistence inputs below. This-and-following updates and deletion use the explicit atomic split contract below. Explicit new-series creation and one-off conversion use the separate creation contract below. Do not treat an occurrence edit as permission to rewrite a series.


### Default-editor recurrence scopes

Supply current `series` definitions, `seriesMutationHandler` and optionally `seriesEditPolicy` alongside the occurrence `mutationHandler`. Handle `seriesMutationComplete` to replace/delete your series and regenerate the bound events. This does not enable automatic expansion or storage. If the definition/series handler is absent, the editor remains occurrence-only.

This occurrence is the default. Entire series loads the original series anchor, timezone, metadata, rule and DST policies. Changing scope resets unsaved field changes. Save reads and validates the current recurrence controls; the nested Apply rule button is optional. Exceptions survive unless Reset cancelled and modified occurrences is explicitly checked. Orphaned exceptions fail validation rather than disappearing. Delete names and confirms the entire-series scope.

`NgbSchedulerSeriesMutation` carries kind, detached series/original snapshots and the initiating occurrence identity. The handler returns the saved series for update, or no value for delete. Series policy runs before persistence, independently of occurrence policy. Stale loaded series are rejected. Pending requests prevent duplicate saves/scope changes/dismissal; errors retain the draft. Destruction aborts and ignores late completion, without promising server rollback. Whole-series writes emit only seriesMutationComplete; occurrence writes emit only mutationComplete. Use atomic persistence and authorization/idempotency checks on your backend.

Whole-series fields use the standard editor rather than a custom field template; custom form validators still apply. Switching scopes preserves control instances and validators but resets values, dirty and touched state. Returning to occurrence scope restores the original form-factory values, including extra controls. Selecting the current scope keeps its draft. This-and-following splitting requires the separate split handler described below.


### Creating and converting series

Provide `seriesIdFactory`, `seriesCreationHandler` and handle `seriesCreated` alongside `mutationHandler`. The default editor offers **Repeat appointment** for new appointments and existing one-offs. Generated occurrences retain their occurrence/series scope controls. The ID factory receives a detached source event, runs once when Repeat is first enabled, and must return a unique nonempty series ID. Retrying retains that ID; backend idempotency remains your responsibility.

`NgbSchedulerSeriesCreation` discriminates `{ kind: 'create', series }` from `{ kind: 'convert', series, original }`. Creation does not save a temporary event. Conversion requires a single backend transaction that checks the original version, inserts the series and removes the one-off. The library never calls the event handler to emulate this transaction. The handler returns the saved series with the allocated ID; `seriesCreated` is the sole completion output. Rebind events and definitions from that result. Optional `seriesCreationPolicy` runs before persistence; backend authorization must still enforce your rules.

Drafts retain resource assignments, local editing-zone intent and exclusive all-day ends. New rules default to daily/eight occurrences and both DST policies default to reject: choose an explicit skip/earlier/later policy when needed. Invalid rules, anchors, new-series exceptions, loaded duplicate series IDs and stale loaded originals fail before persistence. Cancellation leaves bound data unchanged; pending requests block duplicate saves/dismissal, destruction aborts and late results are ignored. Aborting does not promise backend rollback.

```ts
readonly seriesIdFactory: NgbSchedulerSeriesIdFactory = () => crypto.randomUUID();
readonly seriesCreationHandler: NgbSchedulerSeriesCreationHandler = (request, signal) =>
  this.repository.saveSeriesTransaction(request, signal);
// Handle seriesCreated to update series definitions, remove original on conversion,
// and expand the current range. Use server transactions and idempotency keys.
```

Use one aggregate application state update when rebinding conversions. Validate uniqueness against all stored series, not just the definitions loaded by the component. The default dialog requires an occurrence mutation handler for the existing editing entry points; that handler is not invoked when Repeat appointment is enabled.


### This and following

Provide `seriesSplitHandler`, current `series` definitions and `seriesIdFactory` for updates, then handle `seriesSplitComplete`. The default editor offers This and following for generated occurrences. Deletion requires confirmation but does not need a new ID. Occurrence and whole-series handlers are not called for a split. Scope changes reset the draft; failed transactions retain it and the allocated following ID for retry.

`ngbSchedulerSplitSeries(series, originalStart, followingId, changes?, resetFollowingExceptions?)` prepares an immutable `NgbSchedulerSeriesSplit`. Pass a unique new following ID for an update or `null` to delete this and following. Use the generated occurrence's `recurrence.originalStart`, not its moved display timestamp. Allowed changes are the suffix's civil start/end, timezone, event metadata, rule and DST policies. Its start date cannot precede the split date.

Persist the complete result in one transaction: verify `original`, replace it with `before` (or remove it if absent), then insert `following` for update. The handler resolves with no return value after commit. Rebind from the validated `seriesSplitComplete` payload. The library never emulates this as multiple independent writes. Check complete-store uniqueness, versions, authorization and idempotency on your backend; client checks only cover loaded definitions. Aborting does not guarantee backend rollback.

The prefix ends the day before the boundary and keeps earlier exceptions. The suffix starts at the selected original civil time with a new ID; remaining count subtracts prior matching candidates, including cancellations and skipped DST gaps. Weekly interval phase and monthly/yearly patterns are retained. Until/no-end rules retain their ending configuration. Explicit changed rules replace these defaults.

Exceptions are partitioned by original civil key, even when moved across the boundary. Later replacement IDs and recurrence metadata migrate to the following series; their explicit values remain intact. Orphaned exceptions reject the change. Explicit reset removes only suffix exceptions; it never clears prefix exceptions. Deleting at the first occurrence removes the entire source; deleting at the last keeps the preceding schedule. Existing recurrence bounds apply; this is not general RFC5545 splitting.

## Timeline scales

Configure `views` with `timeline-day`, `timeline-week` and `timeline-month`. Day uses hourly columns in the display timezone and distinguishes repeated hours by UTC offset. Week starts on `weekStartsOn`. Month covers its calendar dates. On Week and Month, `hiddenDays` removes columns while the datasource still receives the full exclusive-end range.

Events sharing a resource appear on the same horizontal timeline, with overlapping bars stacked. Each resource row displays twelve events per page. Use `eventActivate` or enable `showEventPreview` to inspect an event. Use the time-grid views for slot selection and drag scheduling.

## Year overview

Set `view="year"` to display twelve Gregorian mini-calendars. The datasource receives January 1 through the next January 1 (exclusive). Supply events intersecting that range, including events already underway. Counts include each loaded appointment on every occupied civil date in the display timezone. All-day end dates are exclusive.

Include `day` in `views` to enable date drill-down. Tab between months, use Left/Right for adjacent dates or Up/Down for adjacent weeks, and press Enter or Space to open Day. Configuring only Year produces a read-only overview. Year respects locale and `weekStartsOn`, includes all weekdays and combines resources.

## Custom view

Enable one application renderer with a `{ type: 'custom', label: 'Handover' }` entry in `views`. Supply `customView` with synchronous `range(date, timeZone)` and `navigate(date, direction, timeZone)` callbacks. Use civil date strings; the range must include its anchor and have an exclusive end. Keep both callbacks deterministic across server and browser.

Import `NgbSchedulerCustomViewDirective` and declare `<ng-template ngbSchedulerCustomView #board="ngbSchedulerCustomView" let-events let-activate="activate">`. Bind `[customViewTemplate]="board.template"`. The template receives intersecting events, the selected date, range, locale and activation callback. Use native event buttons for focus and keyboard access. The Scheduler owns remote loading, cancellation, error handling and event previews; the application owns template layout and interaction.

## Typed presentation templates

Use a standalone template directive and bind its typed reference to the corresponding input. For example, declare `<ng-template ngbSchedulerEventTemplate #title="ngbSchedulerEventTemplate" let-event>{{event.title}}</ng-template>` and bind `[eventTemplate]="title.template"`. Slot, Header, Resource and Empty use the same naming convention. Editor uses `ngbSchedulerEditorTemplate` with the existing `editorFieldsTemplate` input.

Event and slot templates render inside native buttons. Keep their content noninteractive. Date headings receive the civil date and localized label. Resource headings receive the label and assignment IDs. The empty-state context distinguishes events, hidden days and missing resources, and supplies a date for an empty Agenda day. Year and application-rendered custom views own their presentation. The editor context exposes the existing reactive form, event and mutation kind. The Scheduler retains dialog focus, validation, confirmation and persistence.

### Toolbar and view declarations

Bind a template marked with `ngbSchedulerToolbar` using `[toolbarTemplate]="tools.template"` and `#tools="ngbSchedulerToolbar"`. The implicit context exposes date and view navigation. Provide accessible names for your buttons and selectors. The existing `showToolbar` input controls visibility.

Use direct child templates such as `<ng-template ngbSchedulerView="day" label="Daily reviews" />` to configure views in markup. Import the standalone directives you use. Declarations supply the entire ordered list while present. With no declarations, the Scheduler uses the existing views array. Both forms share option validation, range loading and active-view fallback.

## Localization and PDF export

Bind `locale` and an IANA `timeZone` for localized display. Set `weekStartsOn` from your application's week convention and use HTML `dir="rtl"` for right-to-left layout. Supply `messages.text` for built-in control labels and displayed errors. Use `messages.recurrenceSummary` for language-specific plural and calendar rules. Missing entries use the English default.

Call `ngbSchedulerExportPdf(document, events, range, resources, locale)` to obtain a PDF Blob. The optional adapter accepts a fresh portrait A4 document in millimetres with jsPDF-compatible text measurement and pagination. Load a font that supports your users' script before export. Pass the events actually loaded for the requested range. Resource names come from the definitions passed to the exporter, and the end date is exclusive.
