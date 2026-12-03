import { schedulerPersistMutation } from './scheduler-mutation';
import { NgbSchedulerEvent, NgbSchedulerMutation, NgbSchedulerMutationKind } from './scheduler.types';
const event:NgbSchedulerEvent={id:'locked',title:'Confirmed review',start:'2026-12-02T09:00:00Z',end:'2026-12-02T10:00:00Z',resources:{staff:['maya']}};
const signal=()=>new AbortController().signal;
describe('Scheduler restriction boundaries',()=>{
 it.each<NgbSchedulerMutationKind>(['create','update','delete'])('rejects %s before persistence',async kind=>{
  const handler=jest.fn();const request:NgbSchedulerMutation={kind,event,original:event};
  await expect(schedulerPersistMutation(request,handler,()=> 'Not permitted',signal())).rejects.toThrow('Not permitted');expect(handler).not.toHaveBeenCalled();
 });
 it('preserves occurrence identity across policy and handler boundaries',async()=>{
  const original={...event,recurrence:{seriesId:'series',originalStart:'2026-12-02T09:00:00.000'}};
  const handler=jest.fn(async request=>request.event);
  await expect(schedulerPersistMutation({kind:'update',original,event:{...original,recurrence:{...original.recurrence,seriesId:'other'}}},handler,undefined,signal())).rejects.toThrow('identity');expect(handler).not.toHaveBeenCalled();
  const result=await schedulerPersistMutation({kind:'update',original,event:original},handler,request=>{request.event.recurrence!.seriesId='changed';return null;},signal());
  expect(result.event.recurrence).toEqual(original.recurrence);expect(original.recurrence.seriesId).toBe('series');
 });
 it('isolates policy and handler mutations from each other and original metadata',async()=>{
  const original={...event,resources:{staff:['maya']}};
  const result=await schedulerPersistMutation({kind:'update',event:{...original,title:'Draft'},original},async request=>{
   expect(request.event.title).toBe('Draft');expect(request.original!.title).toBe('Confirmed review');
   request.original!.title='Handler mutation';return request.event;
  },request=>{request.event.title='Policy mutation';request.original!.title='Policy mutation';return null;},signal());
  expect(result.original!.title).toBe('Confirmed review');expect(original.title).toBe('Confirmed review');expect(event.resources!.staff).toEqual(['maya']);
 });
 it('captures the operation before awaiting an application handler',async()=>{
  const request:NgbSchedulerMutation={kind:'update',event:{...event,title:'Draft'},original:{...event}};
  let resolve!:(event:NgbSchedulerEvent)=>void;
  const saving=schedulerPersistMutation(request,()=>new Promise<NgbSchedulerEvent>(r=>resolve=r),undefined,signal());
  request.kind='delete';request.event.id='changed';request.original!.title='Changed while pending';
  resolve({...event,title:'Saved'});const result=await saving;
  expect(result.kind).toBe('update');expect(result.event.id).toBe('locked');expect(result.original!.title).toBe('Confirmed review');
 });
 it('checks deletion restrictions against the confirmed original',async()=>{
  const handler=jest.fn();await expect(schedulerPersistMutation({kind:'delete',event:{...event,title:'Unlocked'},original:event},handler,request=>request.event.title==='Confirmed review'?'Locked':null,signal())).rejects.toThrow('Locked');expect(handler).not.toHaveBeenCalled();
 });
});
