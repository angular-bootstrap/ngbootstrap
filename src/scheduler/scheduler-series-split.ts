import { NgbSchedulerSeriesSplit, ngbSchedulerSplitSeries } from './scheduler-recurrence';
/** Atomically replace/remove original and insert the following series. Resolve only after commit. */
export type NgbSchedulerSeriesSplitHandler=(request:NgbSchedulerSeriesSplit,signal:AbortSignal)=>Promise<void>;
export type NgbSchedulerSeriesSplitPolicy=(request:NgbSchedulerSeriesSplit)=>string|null;
export async function schedulerPersistSeriesSplit(request:NgbSchedulerSeriesSplit,handler:NgbSchedulerSeriesSplitHandler,policy:NgbSchedulerSeriesSplitPolicy|undefined,signal:AbortSignal):Promise<NgbSchedulerSeriesSplit> {
 if(signal.aborted)throw new Error('Request cancelled.');
 if(!['update','delete'].includes(request.kind)||request.occurrence.seriesId!==request.original.id)throw new Error('Invalid series split identity.');
 const next=request.kind==='update'?request.following:undefined;
 if(request.kind==='update' && !next)throw new Error('An update requires a following series.');
 const validated=ngbSchedulerSplitSeries(request.original,request.occurrence.originalStart,next?.id??null,next?{start:next.start,end:next.end,event:next.event,timeZone:next.timeZone,rule:next.rule,gap:next.gap,fold:next.fold}:{},request.resetFollowingExceptions);
 if(JSON.stringify(validated.before)!==JSON.stringify(request.before)||next&&JSON.stringify(validated.kind==='update'?validated.following.exceptions:[])!==JSON.stringify(next.exceptions))throw new Error('Split history and exceptions must match the original series.');
 const copy=():NgbSchedulerSeriesSplit=>JSON.parse(JSON.stringify(validated)) as NgbSchedulerSeriesSplit;
 const reason=policy?.(copy());if(reason)throw new Error(reason);
 await handler(copy(),signal);if(signal.aborted)throw new Error('Request cancelled.');return copy();
}
