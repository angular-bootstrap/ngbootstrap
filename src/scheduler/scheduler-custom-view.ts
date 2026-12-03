import { Directive, TemplateRef, inject } from '@angular/core';
import { schedulerCivilDate, schedulerDate } from './scheduler-date';
import { NgbSchedulerDate, NgbSchedulerEvent, NgbSchedulerRange } from './scheduler.types';

/** Application-owned date rules for the optional custom view. Use deterministic civil dates. */
export interface NgbSchedulerCustomView {
  /** Return the first included date and exclusive end. The range must contain the anchor date. */
  range(date: NgbSchedulerDate, timeZone: string): Pick<NgbSchedulerRange,'start'|'end'>;
  /** Return the anchor for the previous (-1) or next (+1) range. */
  navigate(date: NgbSchedulerDate, direction: -1 | 1, timeZone: string): NgbSchedulerDate;
}

/** Bind let-events, let-range="range" and let-activate="activate" on the custom template. */
export interface NgbSchedulerCustomViewContext {
  $implicit: readonly NgbSchedulerEvent[];
  date: NgbSchedulerDate;
  range: Readonly<NgbSchedulerRange>;
  locale: string;
  activate: (event: NgbSchedulerEvent) => void;
}

/** Marks a template for strict context checking and exposes its typed template reference. */
@Directive({selector:'ng-template[ngbSchedulerCustomView]', exportAs:'ngbSchedulerCustomView', standalone:true})
export class NgbSchedulerCustomViewDirective {
  readonly template: TemplateRef<NgbSchedulerCustomViewContext> = inject(TemplateRef);
  static ngTemplateContextGuard(_dir: NgbSchedulerCustomViewDirective, _value: unknown): _value is NgbSchedulerCustomViewContext {
    return true;
  }
}

export function schedulerCustomRange(definition: NgbSchedulerCustomView, date: string, timeZone: string): NgbSchedulerRange {
  schedulerDate(date);
  const result = definition.range(date,timeZone);
  if (!result) throw new Error('The custom view must return a date range.');
  const {start,end} = result;
  schedulerDate(start);
  schedulerDate(end);
  if (start > date || date >= end) throw new Error('The custom range must include the selected date and have an exclusive end.');
  return {start,end,timeZone,view:'custom'};
}

export function schedulerCustomEvents(events: readonly NgbSchedulerEvent[], range: NgbSchedulerRange): NgbSchedulerEvent[] {
  const format = new Intl.DateTimeFormat('en-US',{timeZone:range.timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
  return events.filter(event => {
    if (event.allDay) return event.start < range.end && event.end > range.start;
    const first = schedulerCivilDate(new Date(event.start),range.timeZone,format);
    const last = schedulerCivilDate(new Date(Date.parse(event.end)-1),range.timeZone,format);
    return first < range.end && last >= range.start;
  });
}
