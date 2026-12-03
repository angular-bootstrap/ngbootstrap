/** Internal normalized civil-time axis shared by layout and selection. */
export interface SchedulerAxisOptions {
  startHour: number; endHour: number; slotMinutes: number;
  startTime?: string; endTime?: string; slotDuration?: number; slotDivisions?: number;
  pixelsPerMinute: number;
}
export function schedulerTimeMinutes(time: string, allowEnd = false): number {
  if (allowEnd && time === '24:00') return 1440;
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Use HH:mm times; only endTime permits 24:00.');
  const [h,m] = time.split(':').map(Number); return h * 60 + m;
}
export function schedulerAxis(options: SchedulerAxisOptions, fullDay = false) {
  const start = options.startTime === undefined ? options.startHour * 60 : schedulerTimeMinutes(options.startTime);
  const end = options.endTime === undefined ? options.endHour * 60 : schedulerTimeMinutes(options.endTime, true);
  if ((options.startTime === undefined && !Number.isInteger(options.startHour)) ||
      (options.endTime === undefined && !Number.isInteger(options.endHour)) || start < 0 || end > 1440 || !(start < end)) throw new Error('Visible times must be ordered within 00:00–24:00.');
  const duration = options.slotDuration ?? options.slotMinutes, divisions = options.slotDivisions ?? 1;
  if (options.slotDuration === undefined && ![15,30,60].includes(options.slotMinutes)) throw new Error('Legacy slotMinutes must be 15, 30 or 60.');
  if (!Number.isInteger(duration) || duration < 1 || duration > 1440 || !Number.isInteger(divisions) || divisions < 1 || !Number.isInteger(duration / divisions)) throw new Error('Use a positive whole-minute slotDuration and slotDivisions that divide it evenly.');
  if (!Number.isFinite(options.pixelsPerMinute) || options.pixelsPerMinute < 0.5 || options.pixelsPerMinute > 4) throw new Error('pixelsPerMinute must be between 0.5 and 4.');
  const lower = fullDay ? 0 : start, upper = fullDay ? 1440 : end, interval = duration / divisions;
  if (Math.ceil((upper-lower)/interval) > 288) throw new Error('Use at most 288 time slots per day.');
  const slots = Array.from({length:Math.ceil((upper-lower)/interval)}, (_,i) => {
    const minute = lower + i * interval;
    return {time:`${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`, top:(minute-lower)*options.pixelsPerMinute, height:Math.min(interval,upper-minute)*options.pixelsPerMinute, major:i%divisions===0};
  });
  return {start:lower,end:upper,interval,slots,height:(upper-lower)*options.pixelsPerMinute};
}
