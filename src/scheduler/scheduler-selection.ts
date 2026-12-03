import { NgbSchedulerSlot, NgbSchedulerSlotRange } from './scheduler.types';
import { schedulerAddDays } from './scheduler-date';
export function schedulerSlotKey(slot: NgbSchedulerSlot): string { return `${slot.date}T${slot.time}`; }
/** Normalize direction and include the entire final slot, including midnight rollover. */
export function schedulerSlotRange(a: NgbSchedulerSlot, b: NgbSchedulerSlot, duration: number, endLimit = 1440): NgbSchedulerSlotRange {
  const [start, last] = schedulerSlotKey(a) <= schedulerSlotKey(b) ? [a,b] : [b,a];
  const [hours, minutes] = last.time.split(':').map(Number);
  const endMinutes = Math.min(hours * 60 + minutes + duration, endLimit);
  return {start: {...start}, end: {date: schedulerAddDays(last.date, Math.floor(endMinutes / 1440)), time: `${String(Math.floor(endMinutes % 1440 / 60)).padStart(2,'0')}:${String(endMinutes % 60).padStart(2,'0')}`, timeZone: last.timeZone}};
}
