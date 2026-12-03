import { NgbSchedulerView, NgbSchedulerViewConfig, NgbSchedulerViewOptions } from './scheduler.types';
import { SchedulerAxisOptions, schedulerAxis, schedulerTimeMinutes } from './scheduler-axis';
export const SCHEDULER_VIEWS: readonly NgbSchedulerView[] = ['day','multi-day','week','work-week','agenda','month','multi-week','timeline-day','timeline-week','timeline-month','year'];
export const SCHEDULER_VIEW_LABELS: Record<NgbSchedulerView,string> = {day:'Day','multi-day':'Multi-Day',week:'Week','work-week':'Work Week',agenda:'Agenda',month:'Month','multi-week':'Multi-Week','timeline-day':'Timeline Day','timeline-week':'Timeline Week','timeline-month':'Timeline Month',year:'Year',custom:'Custom'};
export interface SchedulerSettings extends SchedulerAxisOptions {
  maxEventColumns?: number; maxAllDayRows?: number;
  highlightOngoingEvents?: boolean; showBusinessHours?: boolean; businessStartTime?: string; businessEndTime?: string; businessDays?: readonly number[];
  hiddenDays?: readonly number[]; scrollTime?: string;
  showAllDay: boolean; showCurrentTime: boolean; weekStartsOn: number; multiDayCount: number; multiWeekCount?: number; workDays: readonly number[];
}
const timeOptions = ['startTime','endTime','slotDuration','slotDivisions','pixelsPerMinute','showAllDay','showCurrentTime','scrollTime','showBusinessHours','businessStartTime','businessEndTime','businessDays','maxEventColumns','maxAllDayRows'];
export function schedulerConfiguredViews(input: readonly (NgbSchedulerView | NgbSchedulerViewConfig)[]): NgbSchedulerViewConfig[] {
  if (!Array.isArray(input) || !input.length || input.length > SCHEDULER_VIEWS.length + 1) throw new Error('Configure a nonempty list of unique Scheduler views.');
  const result = input.map(item => typeof item === 'string' ? {type:item} : item);
  const seen = new Set<string>();
  for (const view of result) {
    if (!view || (view.type !== 'custom' && !SCHEDULER_VIEWS.includes(view.type)) || seen.has(view.type)) throw new Error('Scheduler views must use unique supported types.');
    seen.add(view.type);
    if (view.label !== undefined && (typeof view.label !== 'string' || !view.label.trim())) throw new Error('View labels must be nonempty.');
    if (view.options !== undefined && (!view.options || typeof view.options !== 'object' || Array.isArray(view.options))) throw new Error('View options must be an object.');
    for (const [key,value] of Object.entries(view.options ?? {})) {
      if (value === undefined) continue;
      if (view.type === 'custom') throw new Error('Configure custom display settings in the template.');
      const supported = (key === 'highlightOngoingEvents' && view.type !== 'year') || (key === 'hiddenDays' && view.type !== 'day' && view.type !== 'timeline-day' && view.type !== 'year') || (['day','multi-day','week','work-week'].includes(view.type) && timeOptions.includes(key)) ||
        (key === 'weekStartsOn' && ['week','work-week','month','multi-week','timeline-week','year'].includes(view.type)) ||
        (key === 'multiWeekCount' && view.type === 'multi-week') || (key === 'multiDayCount' && view.type === 'multi-day') || (key === 'workDays' && view.type === 'work-week');
      if (!supported) throw new Error(`${key} is not supported as an override for ${view.type}.`);
    }
  }
  return result.map(view => ({...view, options:{...view.options}}));
}
export function schedulerViewSettings(global: SchedulerSettings, options: NgbSchedulerViewOptions = {}): SchedulerSettings {
  const result: SchedulerSettings = {
    maxEventColumns:global.maxEventColumns ?? 3,maxAllDayRows:global.maxAllDayRows ?? 3,
    highlightOngoingEvents:global.highlightOngoingEvents ?? false, showBusinessHours:global.showBusinessHours ?? false, businessStartTime:global.businessStartTime ?? '09:00',businessEndTime:global.businessEndTime ?? '17:00',businessDays:global.businessDays ?? [1,2,3,4,5],
    hiddenDays:global.hiddenDays ?? [],scrollTime:global.scrollTime,
    startHour:global.startHour,endHour:global.endHour,slotMinutes:global.slotMinutes,
    startTime:global.startTime,endTime:global.endTime,slotDuration:global.slotDuration,slotDivisions:global.slotDivisions,
    pixelsPerMinute:global.pixelsPerMinute,showAllDay:global.showAllDay,showCurrentTime:global.showCurrentTime,
    weekStartsOn:global.weekStartsOn,multiDayCount:global.multiDayCount,multiWeekCount:global.multiWeekCount ?? 3,workDays:global.workDays,
    ...Object.assign({}, ...Object.entries(options).filter(([,value])=>value !== undefined).map(([key,value])=>({[key]:value}))),
  };
  schedulerAxis(result);
  for (const value of [result.maxEventColumns,result.maxAllDayRows]) if (!Number.isInteger(value) || value! < 1 || value! > 10) throw new Error('Event column and all-day row limits must be 1–10.');
  if (typeof result.highlightOngoingEvents !== 'boolean' || typeof result.showBusinessHours !== 'boolean') throw new Error('Highlight and business-hour settings must be boolean.');
  if (schedulerTimeMinutes(result.businessStartTime!) >= schedulerTimeMinutes(result.businessEndTime!,true)) throw new Error('Business start must precede business end within one civil day.');
  if (!Array.isArray(result.businessDays) || result.businessDays.some(day=>!Number.isInteger(day) || day<0 || day>6) || new Set(result.businessDays).size!==result.businessDays.length) throw new Error('businessDays must contain unique weekdays 0–6.');

  if (!Array.isArray(result.hiddenDays) || result.hiddenDays.some(day=>!Number.isInteger(day) || day<0 || day>6) || new Set(result.hiddenDays).size!==result.hiddenDays.length || result.hiddenDays.length===7) throw new Error('hiddenDays must contain unique weekdays 0–6 and leave at least one weekday.');
  if (result.scrollTime !== undefined) schedulerTimeMinutes(result.scrollTime);

  if (typeof result.showAllDay !== 'boolean' || typeof result.showCurrentTime !== 'boolean') throw new Error('View visibility settings must be boolean.');
  if (!Number.isInteger(result.weekStartsOn) || result.weekStartsOn < 0 || result.weekStartsOn > 6) throw new Error('weekStartsOn must be 0–6.');
  if (!Number.isInteger(result.multiWeekCount) || result.multiWeekCount! < 1 || result.multiWeekCount! > 6) throw new Error('multiWeekCount must be 1–6.');
  if (!Number.isInteger(result.multiDayCount) || result.multiDayCount < 1 || result.multiDayCount > 14) throw new Error('multiDayCount must be 1–14.');
  if (!Array.isArray(result.workDays) || !result.workDays.length || result.workDays.some(day=>!Number.isInteger(day) || day<0 || day>6) || new Set(result.workDays).size!==result.workDays.length) throw new Error('workDays must contain unique weekdays from 0 to 6.');
  return {...result,hiddenDays:[...(result.hiddenDays ?? [])],workDays:[...result.workDays]};
}
