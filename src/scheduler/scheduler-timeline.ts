import { schedulerAddDays, schedulerCivilDate, schedulerDate } from './scheduler-date';
import { NgbSchedulerEvent, NgbSchedulerRange } from './scheduler.types';

export interface Band { label: string; start: number; end: number; }
export interface Bar { event: NgbSchedulerEvent; left: number; right: number; }
const hour = 3600000;

// Find the first instant belonging to this civil date. Local midnight can be missing or repeated.
function dayBoundary(date: string, zone: string, format: Intl.DateTimeFormat): number {
  const midnight = schedulerDate(date).getTime();
  let low = midnight - 36 * hour, high = midnight + 36 * hour;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (schedulerCivilDate(new Date(mid), zone, format) < date) low = mid + 1;
    else high = mid;
  }
  return low;
}

export function schedulerTimeline(range: NgbSchedulerRange, events: readonly NgbSchedulerEvent[], hidden: readonly number[], locale: string) {
  const hourly = range.view === 'timeline-day';
  const civil = new Intl.DateTimeFormat('en-US', {timeZone:range.timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
  const labels = new Intl.DateTimeFormat(locale, hourly
    ? {timeZone:range.timeZone,hour:'numeric',minute:'2-digit',timeZoneName:'shortOffset'}
    : {timeZone:'UTC',weekday:'short',day:'numeric',month:'short'});
  const bands: Band[] = [];
  const dates: string[] = [];
  if (hourly) {
    const end = dayBoundary(range.end,range.timeZone,civil);
    for (let t = dayBoundary(range.start,range.timeZone,civil); t < end; t += hour) {
      bands.push({label:labels.format(t), start:t, end:Math.min(t+hour,end)});
    }
  } else {
    for (let d = range.start; d < range.end; d = schedulerAddDays(d,1)) {
      if (hidden.includes(schedulerDate(d).getUTCDay())) continue;
      dates.push(d);
      bands.push({label:labels.format(schedulerDate(d)),start:dates.length-1,end:dates.length});
    }
  }
  const bars: Bar[] = [];
  for (const event of events) {
    if (!bands.length) break;
    let left: number, right: number;
    if (hourly) {
      if (event.allDay && (event.start >= range.end || event.end <= range.start)) continue;
      const origin = bands[0].start, limit = bands[bands.length-1].end;
      const start = event.allDay ? origin : Math.max(origin,Date.parse(event.start));
      const end = event.allDay ? limit : Math.min(limit,Date.parse(event.end));
      if (end <= start) continue;
      const position = (instant:number) => {
        const index = Math.min(Math.floor((instant-origin)/hour),bands.length-1);
        return index + (instant-bands[index].start)/(bands[index].end-bands[index].start);
      };
      left = position(start); right = position(end);
    } else {
      const first = event.allDay ? event.start : schedulerCivilDate(new Date(event.start),range.timeZone,civil);
      const last = event.allDay ? schedulerAddDays(event.end,-1) : schedulerCivilDate(new Date(Date.parse(event.end)-1),range.timeZone,civil);
      left = dates.findIndex(d => d >= first);
      if (left < 0 || dates[left] > last) continue;
      right = left + 1;
      while (right < dates.length && dates[right] <= last) right++;
    }
    bars.push({event,left,right});
  }
  bars.sort((a,b)=>a.left-b.left || b.right-a.right || a.event.id.localeCompare(b.event.id));
  return {bands,bars};
}

export function schedulerTimelinePage(bars: readonly Bar[], page: number) {
  const ends: number[] = [];
  return bars.slice(page*12,page*12+12).map(bar => {
    let row = ends.findIndex(end=>end<=bar.left);
    if (row < 0) row = ends.length;
    ends[row] = bar.right;
    return {...bar,row};
  });
}
