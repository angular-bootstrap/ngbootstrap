import { NgbSchedulerEvent } from './scheduler.types';
import { schedulerCivilDate, schedulerAddDays } from './scheduler-date';

export interface SchedulerPlacement {
  event: NgbSchedulerEvent;
  top: number;
  height: number;
  column: number;
  columns: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
}
/** Pure wall-clock layout. All dimensions are minutes/percentages, never DOM measurements. */
export function schedulerLayout(events: readonly NgbSchedulerEvent[], date: string, zone: string, startHour: number, endHour: number): SchedulerPlacement[] {
  const format = new Intl.DateTimeFormat('en-GB-u-hc-h23', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const minutes = (iso: string) => {
    const parts = format.formatToParts(new Date(iso));
    const value = (name: string) => Number(parts.find(p => p.type === name)?.value ?? 0);
    return value('hour') * 60 + value('minute') + value('second') / 60;
  };
  const lower = startHour * 60, upper = endHour * 60;
  const segments = events.filter(e => !e.allDay).map(event => {
    const first = schedulerCivilDate(new Date(event.start), zone);
    const last = schedulerCivilDate(new Date(event.end), zone);
    const start = first < date ? 0 : minutes(event.start);
    const end = last > date ? 1440 : minutes(event.end);
    // A backwards wall-clock span during a DST fold cannot be represented safely
    // on this uniform civil-time axis. Keep it in a visible exception list.
    return { event, start, end, first, last };
  }).filter(s => s.first <= date && s.last >= date && s.end > lower && s.start < upper && s.end > s.start)
    .sort((a, b) => a.start - b.start || b.end - a.end || a.event.id.localeCompare(b.event.id));
  const result: SchedulerPlacement[] = [];
  let cluster: SchedulerPlacement[] = [], ends: number[] = [], clusterEnd = -1;
  const flush = () => { for (const item of cluster) item.columns = ends.length; cluster = []; ends = []; };
  for (const s of segments) {
    const start = Math.max(lower, s.start), end = Math.min(upper, s.end);
    if (start >= clusterEnd) { flush(); clusterEnd = -1; }
    let column = ends.findIndex(value => value <= start);
    if (column === -1) column = ends.length;
    ends[column] = end; clusterEnd = Math.max(clusterEnd, end);
    const item: SchedulerPlacement = { event: s.event, top: start - lower, height: end - start, column, columns: 1, continuesBefore: s.start < lower, continuesAfter: s.end > upper };
    cluster.push(item); result.push(item);
  }
  flush();
  return result;
}

export interface SchedulerAllDaySpan {
  event: NgbSchedulerEvent;
  startColumn: number;
  columnSpan: number;
  row: number;
  continuesBefore: boolean;
  continuesAfter: boolean;
}
/** Pack exclusive-end all-day events into rows, splitting at hidden civil dates. */
export function schedulerAllDayLayout(events: readonly NgbSchedulerEvent[], dates: readonly string[]): SchedulerAllDaySpan[] {
  const spans: SchedulerAllDaySpan[] = [];
  for (const event of events.filter(e => e.allDay)) {
    let first = -1;
    const finish = (end: number) => {
      if (first < 0) return;
      spans.push({event, startColumn: first, columnSpan: end - first, row: 0,
        continuesBefore: event.start < dates[first], continuesAfter: event.end > schedulerAddDays(dates[end - 1], 1)});
      first = -1;
    };
    for (let i = 0; i < dates.length; i++) {
      if (first >= 0 && dates[i] !== schedulerAddDays(dates[i - 1], 1)) finish(i);
      if (event.start <= dates[i] && dates[i] < event.end) { if (first < 0) first = i; }
      else finish(i);
    }
    finish(dates.length);
  }
  spans.sort((a,b) => a.startColumn - b.startColumn || b.columnSpan - a.columnSpan || a.event.id.localeCompare(b.event.id));
  const ends: number[] = [];
  for (const span of spans) {
    let row = ends.findIndex(end => end <= span.startColumn);
    if (row < 0) row = ends.length;
    ends[row] = span.startColumn + span.columnSpan; span.row = row;
  }
  return spans;
}
