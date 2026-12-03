import { NgbSchedulerEvent, NgbSchedulerRange, NgbSchedulerView } from './scheduler.types';

export function schedulerDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) throw new Error('Use a valid YYYY-MM-DD date.');
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error('Use a valid YYYY-MM-DD date.');
  return date;
}
export function schedulerAddDays(value: string, days: number): string {
  const date = schedulerDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  const result = date.toISOString().slice(0, 10);
  schedulerDate(result);
  return result;
}
export function schedulerRange(date: string, view: NgbSchedulerView, timeZone: string, weekStartsOn: number, multiDayCount = 3, multiWeekCount = 3): NgbSchedulerRange {
  const parsed = schedulerDate(date);
  new Intl.DateTimeFormat('en', { timeZone }).format(parsed);
  if (!['day', 'multi-day', 'week', 'work-week', 'agenda', 'month', 'multi-week', 'timeline-day', 'timeline-week', 'timeline-month', 'year'].includes(view)) throw new Error('Choose a supported Scheduler view.');
  if (!Number.isInteger(weekStartsOn) || weekStartsOn < 0 || weekStartsOn > 6) throw new Error('weekStartsOn must be 0–6.');
  if (!Number.isInteger(multiDayCount) || multiDayCount < 1 || multiDayCount > 14) throw new Error('multiDayCount must be 1–14.');
  if (!Number.isInteger(multiWeekCount) || multiWeekCount < 1 || multiWeekCount > 6) throw new Error('multiWeekCount must be 1–6.');
  if (view === 'timeline-month' || view === 'year') {
    if (view === 'year') parsed.setUTCMonth(0,1);
    parsed.setUTCDate(1);
    const start = parsed.toISOString().slice(0,10);
    parsed.setUTCMonth(parsed.getUTCMonth()+(view === 'year' ? 12 : 1));
    const end = parsed.toISOString().slice(0,10);
    schedulerDate(end);
    return {start,end,view,timeZone};
  }
  if (view === 'month') {
    parsed.setUTCDate(1);
    const first = parsed.toISOString().slice(0, 10);
    const start = schedulerAddDays(first, -((parsed.getUTCDay() - weekStartsOn + 7) % 7));
    parsed.setUTCMonth(parsed.getUTCMonth() + 1);
    const end = schedulerAddDays(parsed.toISOString().slice(0, 10), (weekStartsOn - parsed.getUTCDay() + 7) % 7);
    return { start, end, view, timeZone };
  }
  const start = (view === 'week' || view === 'work-week' || view === 'multi-week' || view === 'timeline-week') ? schedulerAddDays(date, -((parsed.getUTCDay() - weekStartsOn + 7) % 7)) : date;
  return { start, end: schedulerAddDays(start, view === 'day' || view === 'timeline-day' ? 1 : view === 'multi-day' ? multiDayCount : view === 'multi-week' ? 7 * multiWeekCount : 7), view, timeZone };
}
export function schedulerCivilDate(instant: Date, timeZone: string, formatter = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })): string {
  const parts = formatter.formatToParts(instant);
  const part = (name: string) => parts.find(p => p.type === name)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
export function schedulerValidateEvents(events: readonly NgbSchedulerEvent[]): void {
  if (!Array.isArray(events) || events.length > 10000) throw new Error('Provide at most 10,000 events for the visible range.');
  const ids = new Set<string>();
  for (const event of events) {
    if (!event || typeof event.id !== 'string' || !event.id || ids.has(event.id) || typeof event.title !== 'string' || !event.title.trim()) throw new Error('Events need unique nonempty string IDs and titles.');
    ids.add(event.id);
    if (event.description !== undefined && typeof event.description !== 'string') throw new Error('Event descriptions must be plain text.');
    if (event.allDay !== undefined && typeof event.allDay !== 'boolean') throw new Error('allDay must be a boolean.');
    if(event.timeZone!==undefined){
      if(typeof event.timeZone!=='string' || !event.timeZone.trim())throw new Error('Choose a valid event timezone.');
      new Intl.DateTimeFormat('en',{timeZone:event.timeZone}).format(0);
    }
    if (event.allDay) {
      schedulerDate(event.start); schedulerDate(event.end);
      if (event.end <= event.start) throw new Error('An event end must follow its start.');
    } else {
      const instant = (value: string) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
      if (!instant(event.start) || !instant(event.end)) throw new Error('Timed events require ISO timestamps with an explicit offset.');
      schedulerDate(event.start.slice(0, 10)); schedulerDate(event.end.slice(0, 10));
      if (Date.parse(event.end) <= Date.parse(event.start)) throw new Error('An event end must follow its start.');
    }
  }
}
/** Includes every civil day touched by an event; midnight ends remain exclusive. */
export function schedulerEventOnDate(event: NgbSchedulerEvent, day: string, timeZone: string): boolean {
  if (event.allDay) return event.start <= day && event.end > day;
  return schedulerCivilDate(new Date(event.start), timeZone) <= day && schedulerCivilDate(new Date(Date.parse(event.end) - 1), timeZone) >= day;
}
