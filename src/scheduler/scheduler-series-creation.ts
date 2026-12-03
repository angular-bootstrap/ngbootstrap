import { NgbSchedulerEvent } from './scheduler.types';
import { NgbSchedulerSeries, ngbSchedulerExpandSeries } from './scheduler-recurrence';
import { schedulerAddDays, schedulerValidateEvents } from './scheduler-date';
import { schedulerCloneEvent } from './scheduler-mutation';
import { schedulerCloneSeries } from './scheduler-series-mutation';
/** Conversion replaces the original appointment and inserts the series in one application-owned transaction. */
export type NgbSchedulerSeriesCreation =
 | {kind:'create';series:NgbSchedulerSeries}
 | {kind:'convert';series:NgbSchedulerSeries;original:NgbSchedulerEvent};
export type NgbSchedulerSeriesCreationHandler=(request:NgbSchedulerSeriesCreation,signal:AbortSignal)=>Promise<NgbSchedulerSeries>;
export type NgbSchedulerSeriesCreationPolicy=(request:NgbSchedulerSeriesCreation)=>string|null;
/** Return a unique, stable series ID. Called once when repeating is first enabled in an editor session. */
export type NgbSchedulerSeriesIdFactory=(event:NgbSchedulerEvent)=>string;
export async function schedulerPersistSeriesCreation(request:NgbSchedulerSeriesCreation,handler:NgbSchedulerSeriesCreationHandler,policy:NgbSchedulerSeriesCreationPolicy|undefined,signal:AbortSignal):Promise<NgbSchedulerSeriesCreation> {
 if(signal.aborted)throw new Error('Request cancelled.');
 if(request.kind!=='create' && request.kind!=='convert')throw new Error('Choose series creation or conversion.');
 if(request.kind==='convert'){schedulerValidateEvents([request.original]);if(request.original.recurrence)throw new Error('Only a one-off appointment can be converted.');}
 const series=schedulerCloneSeries(request.series);
 const original=request.kind==='convert'?schedulerCloneEvent(request.original):undefined;
 const validate=(candidate:NgbSchedulerSeries):void=>{
  if(candidate.exceptions?.length)throw new Error('A new series cannot contain occurrence exceptions.');
  ngbSchedulerExpandSeries([candidate],{start:candidate.start.slice(0,10),end:schedulerAddDays(candidate.start.slice(0,10),1),timeZone:candidate.timeZone});
 };
 validate(series);
 const copy=():NgbSchedulerSeriesCreation=>original?{kind:'convert',series:schedulerCloneSeries(series),original:schedulerCloneEvent(original)}:{kind:'create',series:schedulerCloneSeries(series)};
 const reason=policy?.(copy());if(reason)throw new Error(reason);
 const saved=await handler(copy(),signal);
 if(signal.aborted)throw new Error('Request cancelled.');
 if(!saved || saved.id!==series.id)throw new Error('Return the saved series with its allocated ID.');
 validate(saved);return {...copy(),series:schedulerCloneSeries(saved)};
}
