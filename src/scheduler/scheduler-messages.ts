import type { NgbSchedulerRecurrenceRule } from './scheduler-recurrence';

/** Return localized text or fall back to the supplied English message. */
export interface NgbSchedulerMessages {
  text?: (message: string) => string | undefined;
  recurrenceSummary?: (rule: NgbSchedulerRecurrenceRule, fallback: string) => string;
}
