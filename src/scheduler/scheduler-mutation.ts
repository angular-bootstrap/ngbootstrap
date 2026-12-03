import { schedulerValidateEvents } from './scheduler-date';
import { schedulerResourceLanes } from './scheduler-resources';
import { NgbSchedulerEvent, NgbSchedulerMutation, NgbSchedulerMutationHandler, NgbSchedulerEditPolicy } from './scheduler.types';
export function schedulerCloneEvent(event:NgbSchedulerEvent):NgbSchedulerEvent {
 return {...event,...(event.recurrence?{recurrence:{...event.recurrence}}:{}),resources:event.resources ? Object.keys(event.resources).reduce<Record<string,readonly string[]>>((result,key)=>({...result,[key]:[...event.resources![key]]}),{}) : undefined};
}
export async function schedulerPersistMutation(request:NgbSchedulerMutation,handler:NgbSchedulerMutationHandler,policy:NgbSchedulerEditPolicy|undefined,signal:AbortSignal):Promise<NgbSchedulerMutation> {
 if(signal.aborted) throw new Error('Request cancelled.');
 const kind=request.kind;
 if(!['create','update','delete'].includes(kind)) throw new Error('Choose a supported mutation kind.');
 const original=kind==='create'?undefined:request.original && schedulerCloneEvent(request.original);
 if(kind!=='create' && (!original || original.id!==request.event.id)) throw new Error('Update and delete require the original appointment with the same ID.');
 // Deletion always addresses the confirmed original, never a caller-modified draft.
 if(original?.recurrence && kind==='update' && JSON.stringify(original.recurrence)!==JSON.stringify(request.event.recurrence))throw new Error('An occurrence update must retain its original series identity.');
 const draft=schedulerCloneEvent(kind==='delete'?original!:request.event);
 schedulerValidateEvents([draft]);schedulerResourceLanes([],undefined,[draft]);
 const copy=():NgbSchedulerMutation=>({kind,event:schedulerCloneEvent(draft),...(original?{original:schedulerCloneEvent(original)}:{})});
 const reason=policy?.(copy());
 if(reason) throw new Error(reason);
 const result=await handler(copy(),signal);
 if(signal.aborted) throw new Error('Request cancelled.');
 if(kind==='delete') return copy();
 if(!result) throw new Error('The save handler must return the saved appointment.');
 schedulerValidateEvents([result]);schedulerResourceLanes([],undefined,[result]);
 if(kind==='update' && result.id!==draft.id) throw new Error('An update must retain the appointment ID.');
 if(original?.recurrence && JSON.stringify(original.recurrence)!==JSON.stringify(result.recurrence))throw new Error('The saved occurrence must retain its original series identity.');
 return {...copy(),event:schedulerCloneEvent(result)};
}
