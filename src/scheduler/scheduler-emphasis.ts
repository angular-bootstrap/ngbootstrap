import { NgbSchedulerEvent } from './scheduler.types';
import { schedulerDate } from './scheduler-date';
/** Instant-based timed events; civil exclusive dates for all-day events. */
export function schedulerOngoing(events: readonly NgbSchedulerEvent[], now: number, civilDate: string): Set<string> {
  return new Set(events.filter(event => event.allDay ? event.start <= civilDate && civilDate < event.end : Date.parse(event.start) <= now && now < Date.parse(event.end)).map(event=>event.id));
}
/** Minute geometry for non-business regions, clipped to the visible axis. */
export function schedulerNonBusiness(date: string, lower: number, upper: number, start: number, end: number, weekdays: readonly number[]): {top:number;height:number}[] {
  if (!weekdays.includes(schedulerDate(date).getUTCDay())) return [{top:0,height:upper-lower}];
  return [[lower,Math.min(upper,start)],[Math.max(lower,end),upper]].filter(([a,b])=>b>a).map(([a,b])=>({top:a-lower,height:b-a}));
}
