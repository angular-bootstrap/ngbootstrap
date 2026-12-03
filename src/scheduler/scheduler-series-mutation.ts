import { NgbSchedulerSeries, NgbSchedulerOccurrence, ngbSchedulerExpandSeries } from './scheduler-recurrence';
import { schedulerAddDays } from './scheduler-date';
/** Explicit whole-series write. Occurrence writes continue to use NgbSchedulerMutation. */
export interface NgbSchedulerSeriesMutation {
 kind:'update'|'delete';
 series:NgbSchedulerSeries;
 original:NgbSchedulerSeries;
 /** The occurrence from which the user opened the editor. */
 occurrence:NgbSchedulerOccurrence;
}
export type NgbSchedulerSeriesMutationHandler=(request:NgbSchedulerSeriesMutation,signal:AbortSignal)=>Promise<NgbSchedulerSeries|void>;
export type NgbSchedulerSeriesEditPolicy=(request:NgbSchedulerSeriesMutation)=>string|null;
/** Series are JSON data contracts; copies isolate all nested rules and exceptions. */
export function schedulerCloneSeries(series:NgbSchedulerSeries):NgbSchedulerSeries {return JSON.parse(JSON.stringify(series)) as NgbSchedulerSeries;}
function validate(series:NgbSchedulerSeries):void {
 ngbSchedulerExpandSeries([series],{start:series.start.slice(0,10),end:schedulerAddDays(series.start.slice(0,10),1),timeZone:series.timeZone});
}
export async function schedulerPersistSeries(request:NgbSchedulerSeriesMutation,handler:NgbSchedulerSeriesMutationHandler,policy:NgbSchedulerSeriesEditPolicy|undefined,signal:AbortSignal):Promise<NgbSchedulerSeriesMutation> {
 if(signal.aborted)throw new Error('Request cancelled.');
 if(!['update','delete'].includes(request.kind)||!request.original||request.series.id!==request.original.id||request.occurrence.seriesId!==request.original.id)throw new Error('A series write must retain its original series identity.');
 const kind=request.kind,original=schedulerCloneSeries(request.original),series=schedulerCloneSeries(kind==='delete'?original:request.series),occurrence={...request.occurrence};
 validate(series);
 const copy=():NgbSchedulerSeriesMutation=>({kind,series:schedulerCloneSeries(series),original:schedulerCloneSeries(original),occurrence:{...occurrence}});
 const reason=policy?.(copy());if(reason)throw new Error(reason);
 const saved=await handler(copy(),signal);
 if(signal.aborted)throw new Error('Request cancelled.');
 if(kind==='delete')return copy();
 if(!saved||saved.id!==original.id)throw new Error('Return the saved series with its original ID.');
 validate(saved);return {...copy(),series:schedulerCloneSeries(saved)};
}
