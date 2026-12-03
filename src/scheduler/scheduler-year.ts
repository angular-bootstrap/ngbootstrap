import { schedulerCivilDate, schedulerDate } from './scheduler-date';
import { NgbSchedulerEvent, NgbSchedulerRange } from './scheduler.types';

const dayMs = 86400000;
export interface YearDay {
  date: string;
  number: string;
  label: string;
  count: number;
}
export interface YearMonth {
  label: string;
  offset: number;
  days: YearDay[];
}

export function schedulerYear(range: NgbSchedulerRange, events: readonly NgbSchedulerEvent[], weekStartsOn: number, locale: string) {
  const start = schedulerDate(range.start).getTime();
  const end = schedulerDate(range.end).getTime();
  const length = (end - start) / dayMs;
  const changes = new Int32Array(length + 1);
  const civilFormat = new Intl.DateTimeFormat('en-US', {timeZone:range.timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
  const civil = (instant: number) => schedulerCivilDate(new Date(instant),range.timeZone,civilFormat);
  // Two boundary updates per appointment, even if it occupies the entire year.
  for (const event of events) {
    const first = event.allDay ? event.start : civil(Date.parse(event.start));
    const last = event.allDay ? event.end : civil(Date.parse(event.end)-1);
    if (first >= range.end || last < range.start || (event.allDay && last === range.start)) continue;
    const from = first <= range.start ? 0 : (schedulerDate(first).getTime()-start)/dayMs;
    const until = last >= range.end ? length : (schedulerDate(last).getTime()-start)/dayMs + (event.allDay ? 0 : 1);
    changes[from]++;
    changes[until]--;
  }
  const options = {calendar:'gregory',timeZone:'UTC'} as const;
  const monthFormat = new Intl.DateTimeFormat(locale,{...options,month:'long'});
  const weekdayFormat = new Intl.DateTimeFormat(locale,{...options,weekday:'short'});
  const fullDate = new Intl.DateTimeFormat(locale,{...options,weekday:'long',year:'numeric',month:'long',day:'numeric'});
  const number = new Intl.NumberFormat(locale);
  // January 7, 2024 is a Sunday.
  const weekdays = Array.from({length:7},(_,i)=>weekdayFormat.format(Date.UTC(2024,0,7+(weekStartsOn+i)%7)));
  const months: YearMonth[] = [];
  let count = 0;
  for (let i=0; i<length; i++) {
    const date = new Date(start+i*dayMs);
    if (date.getUTCDate() === 1) months.push({label:monthFormat.format(date),offset:(date.getUTCDay()-weekStartsOn+7)%7,days:[]});
    count += changes[i];
    months[months.length-1].days.push({
      date:date.toISOString().slice(0,10),number:number.format(date.getUTCDate()),count,
      label:fullDate.format(date) + ', ' + number.format(count) + (count === 1 ? ' event' : ' events'),
    });
  }
  return {weekdays,months};
}
