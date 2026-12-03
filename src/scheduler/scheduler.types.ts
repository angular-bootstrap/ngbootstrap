/** Civil date in YYYY-MM-DD form; interpreted in the Scheduler display timezone. */
export type NgbSchedulerDate = string;
export type NgbSchedulerView = 'day' | 'multi-day' | 'week' | 'work-week' | 'agenda' | 'month' | 'multi-week' | 'timeline-day' | 'timeline-week' | 'timeline-month' | 'year' | 'custom';
export interface NgbSchedulerEvent {
  id: string;
  /** Generated occurrence identity; application persistence must update the owning series exception. */
  recurrence?: import('./scheduler-recurrence').NgbSchedulerOccurrence;
  title: string;
  /** Optional plain-text details shown by the event preview. */
  description?: string;
  /** ISO timestamp with Z/offset; all-day events instead use YYYY-MM-DD. */
  start: string;
  /** Exclusive end, using the same representation as start. */
  end: string;
  allDay?: boolean;
  /** Optional event editing zone. Timed start/end remain explicit-offset instants. */
  timeZone?: string;
  /** Stable resource keys; multiple assignments show the same event in each matching lane. */
  resources?: Readonly<Record<string, readonly string[]>>;
}
export interface NgbSchedulerRange {
  start: NgbSchedulerDate;
  end: NgbSchedulerDate;
  timeZone: string;
  view: NgbSchedulerView;
}
/** A wall-clock selection, deliberately not an instant: DST may make it ambiguous. */
export interface NgbSchedulerSlot { date: NgbSchedulerDate; time: string; timeZone: string; resources?: Readonly<Record<string, string | null>> }
export type NgbSchedulerDataSource = (range: NgbSchedulerRange, signal: AbortSignal) => Promise<readonly NgbSchedulerEvent[]>;
/** Continuous civil-time range. End is exclusive; resolve DST before booking. */
export interface NgbSchedulerSlotRange {
  start: NgbSchedulerSlot;
  end: NgbSchedulerSlot;
}

/** Optional settings for one enabled view. Undefined inherits the Scheduler input. */
export interface NgbSchedulerViewOptions {
  maxEventColumns?: number;
  maxAllDayRows?: number;
  highlightOngoingEvents?: boolean;
  showBusinessHours?: boolean;
  businessStartTime?: string;
  businessEndTime?: string;
  businessDays?: readonly number[];
  hiddenDays?: readonly number[];
  scrollTime?: string;
  startTime?: string;
  endTime?: string;
  slotDuration?: number;
  slotDivisions?: number;
  pixelsPerMinute?: number;
  showAllDay?: boolean;
  showCurrentTime?: boolean;
  weekStartsOn?: number;
  multiDayCount?: number;
  multiWeekCount?: number;
  workDays?: readonly number[];
}
/** A unique built-in view with an optional toolbar label and settings. */
export interface NgbSchedulerViewConfig {
  type: NgbSchedulerView;
  label?: string;
  options?: NgbSchedulerViewOptions;
}

/** One named resource; keys are stable within their definition. */
export interface NgbSchedulerResourceItem { id: string; label: string; color?: string }
/** Ordered items for an event assignment dimension, such as staff or room. */
export interface NgbSchedulerResource { key: string; label: string; items: readonly NgbSchedulerResourceItem[] }
/** Group dimensions follow this order. At most 100 combinations; four lanes render per page. */
export interface NgbSchedulerGrouping { resources: readonly string[]; orientation: 'horizontal' | 'vertical' }

export type NgbSchedulerMutationKind = 'create' | 'update' | 'delete';
/** Detached draft and original snapshots. The application owns persistence and authorization. */
export interface NgbSchedulerMutation {
  kind: NgbSchedulerMutationKind;
  event: NgbSchedulerEvent;
  original?: NgbSchedulerEvent;
}
/** Return the saved event for create/update; resolve without a value for delete. */
export type NgbSchedulerMutationHandler = (request: NgbSchedulerMutation, signal: AbortSignal) => Promise<NgbSchedulerEvent | void>;
/** Return a user-facing reason to reject an action, or null to allow it. Rechecked on submit. */
export type NgbSchedulerEditPolicy = (request: NgbSchedulerMutation) => string | null;
/** Supply an application-owned ID and initial dates for a new event. */
export type NgbSchedulerEventFactory = (date: NgbSchedulerDate) => NgbSchedulerEvent;

/** Required controls for the default/custom field editor. Timed start/end values are local ISO fields without an offset in the event/editor timezone (UTC by default). */
export interface NgbSchedulerEditorControls {
  title: import('@angular/forms').FormControl<string>;
  description: import('@angular/forms').FormControl<string>;
  allDay: import('@angular/forms').FormControl<boolean>;
  start: import('@angular/forms').FormControl<string>;
  end: import('@angular/forms').FormControl<string>;
}
export type NgbSchedulerEditorForm = import('@angular/forms').FormGroup<NgbSchedulerEditorControls>;
/** Return a fresh initialized form. The library still validates the resulting event before persistence. */
export type NgbSchedulerEditorFormFactory = (event: NgbSchedulerEvent) => NgbSchedulerEditorForm;
export interface NgbSchedulerEditorContext {
  $implicit: NgbSchedulerEditorForm;
  event: NgbSchedulerEvent;
  kind: NgbSchedulerMutationKind;
}
