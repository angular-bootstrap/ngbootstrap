import { FormControl, FormGroup, Validators } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { NgbSchedulerRecurrenceEditorComponent } from './scheduler-recurrence-editor.component';
import { NgbSchedulerSeries } from './scheduler-recurrence';
import { TestBed } from '@angular/core/testing';
import { SchedulerEditorComponent } from './scheduler-editor.component';
import { NgbSchedulerEvent, NgbSchedulerMutationHandler } from './scheduler.types';
const event:NgbSchedulerEvent={id:'1',title:'Review',start:'2026-12-02T09:00:00Z',end:'2026-12-02T10:00:00Z',resources:{staff:['maya']}};
async function create(handler:NgbSchedulerMutationHandler,kind:'create'|'update'|'delete'='update'){
 await TestBed.configureTestingModule({imports:[SchedulerEditorComponent]}).compileComponents();
 const f=TestBed.createComponent(SchedulerEditorComponent);
 f.componentRef.setInput('event',event);f.componentRef.setInput('kind',kind);f.componentRef.setInput('handler',handler);f.detectChanges();
 f.componentInstance.form.setValue({title:'Updated',description:'Details',allDay:false,start:'2026-12-02T09:00',end:'2026-12-02T10:00'});return f;
}
describe('Scheduler mutation editor',()=>{
 it.each(['create','update'] as const)('authors a series from %s with one transaction and a stable retry ID',async(kind)=>{
  const occurrence=jest.fn(),f=await create(occurrence,kind),c=f.componentInstance;
  const id=jest.fn(()=> 'series-new'),handler=jest.fn().mockRejectedValueOnce(new Error('Retry')).mockImplementation(async r=>r.series),done=jest.fn();
  f.componentRef.setInput('creationHandler',handler);f.componentRef.setInput('seriesIdFactory',id);f.detectChanges();c.seriesCreated.subscribe(done);
  c.setRepeating(true);f.detectChanges();expect(c.gap).toBe('reject');expect(c.fold).toBe('reject');
  await c.submit();expect(c.error()).toBe('Retry');expect(c.form.controls.title.value).toBe('Updated');
  await c.submit();expect(done).toHaveBeenCalledTimes(1);expect(id).toHaveBeenCalledTimes(1);expect(occurrence).not.toHaveBeenCalled();
  expect(done.mock.calls[0][0]).toMatchObject({kind:kind==='create'?'create':'convert',series:{id:'series-new',event:{title:'Updated',resources:{staff:['maya']}}}});
  if(kind==='update')expect(done.mock.calls[0][0].original).toEqual(event);else expect(done.mock.calls[0][0].original).toBeUndefined();
  f.destroy();
 });
 it('rejects ambiguous creation anchors until a DST policy is selected',async()=>{
  const f=await create(jest.fn(),'create'),c=f.componentInstance,handler=jest.fn(async r=>r.series);
  f.componentRef.setInput('timeZone','America/Chicago');f.componentRef.setInput('creationHandler',handler);f.componentRef.setInput('seriesIdFactory',()=> 's');f.detectChanges();
  c.form.patchValue({start:'2026-11-01T01:30',end:'2026-11-01T02:30'});c.setRepeating(true);f.detectChanges();await c.submit();expect(handler).not.toHaveBeenCalled();expect(c.error()).not.toBe('');
  c.fold='later';await c.submit();expect(handler).toHaveBeenCalledTimes(1);f.destroy();
 });
 it('preserves exclusive all-day dates and ignores late conversion completion after destruction',async()=>{
  const occurrence=jest.fn(),f=await create(occurrence),c=f.componentInstance;
  let finish!:(s:NgbSchedulerSeries)=>void;let signal!:AbortSignal;let submitted!:NgbSchedulerSeries;
  const handler=jest.fn((r:{series:NgbSchedulerSeries},s:AbortSignal)=>{submitted=r.series;signal=s;return new Promise<NgbSchedulerSeries>(resolve=>finish=resolve);});
  f.componentRef.setInput('creationHandler',handler);f.componentRef.setInput('seriesIdFactory',()=> 'all-day');f.detectChanges();
  c.form.patchValue({allDay:true,start:'2026-12-02',end:'2026-12-03'});c.setRepeating(true);f.detectChanges();
  const done=jest.fn(),cancelled=jest.fn();c.seriesCreated.subscribe(done);c.cancelled.subscribe(cancelled);const pending=c.submit();await c.submit();c.setRepeating(false);c.cancel();
  expect(c.repeating()).toBe(true);expect(handler).toHaveBeenCalledTimes(1);expect(cancelled).not.toHaveBeenCalled();expect(submitted).toMatchObject({start:'2026-12-02',end:'2026-12-03',event:{allDay:true}});
  f.destroy();expect(signal.aborted).toBe(true);finish(submitted);await pending;expect(done).not.toHaveBeenCalled();expect(occurrence).not.toHaveBeenCalled();
 });
 it('saves this-and-following through a separate transaction with a stable retry ID',async()=>{
  const occurrence=jest.fn(),f=await create(occurrence),c=f.componentInstance;
  const series:NgbSchedulerSeries={id:'s',start:'2026-12-01T09:00',end:'2026-12-01T10:00',timeZone:'UTC',event:{title:'Series'},rule:{frequency:'daily',interval:1,count:5},gap:'skip',fold:'later'};
  f.componentRef.setInput('event',{...event,recurrence:{seriesId:'s',originalStart:'2026-12-02T09:00:00.000'}});f.componentRef.setInput('series',series);
  const id=jest.fn(()=> 'next'),handler=jest.fn().mockRejectedValueOnce(new Error('Retry split')).mockResolvedValue(undefined),done=jest.fn(),whole=jest.fn();
  f.componentRef.setInput('seriesIdFactory',id);f.componentRef.setInput('splitHandler',handler);f.componentRef.setInput('seriesHandler',whole);f.detectChanges();c.seriesSplitCompleted.subscribe(done);
  c.changeScope('following');f.detectChanges();expect(c.form.controls.start.value).toBe('2026-12-02T09:00:00.000');
  c.form.controls.title.setValue('Following title');await c.submit();expect(c.error()).toBe('Retry split');expect(c.form.controls.title.value).toBe('Following title');await c.submit();
  expect(done).toHaveBeenCalledTimes(1);expect(id).toHaveBeenCalledTimes(1);expect(done.mock.calls[0][0]).toMatchObject({kind:'update',before:{id:'s',rule:{until:'2026-12-01'}},following:{id:'next',event:{title:'Following title'},rule:{count:4}}});expect(occurrence).not.toHaveBeenCalled();expect(whole).not.toHaveBeenCalled();f.destroy();
 });
 it('confirms following deletion without allocating an ID',async()=>{
  const f=await create(jest.fn(),'delete'),c=f.componentInstance,handler=jest.fn(async()=>undefined),done=jest.fn();
  const series:NgbSchedulerSeries={id:'s',start:'2026-12-01T09:00',end:'2026-12-01T10:00',timeZone:'UTC',event:{title:'Series'},rule:{frequency:'daily',interval:1,count:5},gap:'skip',fold:'later'};
  f.componentRef.setInput('event',{...event,recurrence:{seriesId:'s',originalStart:'2026-12-02T09:00:00.000'}});f.componentRef.setInput('series',series);f.componentRef.setInput('splitHandler',handler);f.detectChanges();c.seriesSplitCompleted.subscribe(done);c.changeScope('following');f.detectChanges();
  expect(handler).not.toHaveBeenCalled();expect(f.nativeElement.textContent).toContain('Earlier occurrences are kept');await c.submit();expect(done.mock.calls[0][0].kind).toBe('delete');expect(done.mock.calls[0][0].following).toBeUndefined();f.destroy();
 });
 it('defaults to occurrence and saves current recurrence controls only through the series handler',async()=>{
  const occurrence=jest.fn(async request=>request.event),f=await create(occurrence),c=f.componentInstance;
  const series:NgbSchedulerSeries={id:'s',start:'2026-12-01T09:00',end:'2026-12-01T10:00',timeZone:'UTC',event:{title:'Series'},rule:{frequency:'daily',interval:1,count:5},gap:'skip',fold:'later'};
  const handler=jest.fn().mockRejectedValueOnce(new Error('Retry series')).mockImplementation(async r=>r.series),done=jest.fn(),eventDone=jest.fn();
  f.componentRef.setInput('event',{...event,recurrence:{seriesId:'s',originalStart:'2026-12-02T09:00:00.000'}});f.componentRef.setInput('series',series);f.componentRef.setInput('seriesHandler',handler);f.detectChanges();
  c.seriesCompleted.subscribe(done);c.completed.subscribe(eventDone);expect(c.scope()).toBe('occurrence');c.changeScope('series');f.detectChanges();expect(c.form.controls.start.value).toBe(series.start);
  const rule=f.debugElement.query(By.directive(NgbSchedulerRecurrenceEditorComponent)).componentInstance as NgbSchedulerRecurrenceEditorComponent;
  rule.interval=0;await c.submit();expect(handler).not.toHaveBeenCalled();expect(c.error()).toContain('interval');
  rule.interval=2;await c.submit();expect(c.error()).toBe('Retry series');expect(c.scope()).toBe('series');await c.submit();
  expect(done).toHaveBeenCalledTimes(1);expect(done.mock.calls[0][0].series.rule.interval).toBe(2);expect(occurrence).not.toHaveBeenCalled();expect(eventDone).not.toHaveBeenCalled();expect(series.rule.interval).toBe(1);f.destroy();
 });
 it('resets scope drafts without replacing custom controls or validators',async()=>{
  await TestBed.configureTestingModule({imports:[SchedulerEditorComponent]}).compileComponents();
  const f=TestBed.createComponent(SchedulerEditorComponent),c=f.componentInstance;
  const note=new FormControl('Approved',{nonNullable:true,validators:Validators.required});
  const form=new FormGroup({title:new FormControl('Custom title',{nonNullable:true}),description:new FormControl('',{nonNullable:true}),allDay:new FormControl(false,{nonNullable:true}),start:new FormControl('2026-12-02T09:00',{nonNullable:true}),end:new FormControl('2026-12-02T10:00',{nonNullable:true}),note});
  const series:NgbSchedulerSeries={id:'s',start:'2026-12-01T09:00',end:'2026-12-01T10:00',timeZone:'UTC',event:{title:'Series'},rule:{frequency:'daily',interval:1,count:5},gap:'skip',fold:'later'};
  f.componentRef.setInput('event',{...event,recurrence:{seriesId:'s',originalStart:'2026-12-02T09:00:00.000'}});
  f.componentRef.setInput('kind','update');f.componentRef.setInput('handler',jest.fn());f.componentRef.setInput('formFactory',()=>form);f.componentRef.setInput('series',series);
  const handler=jest.fn(async r=>r.series);f.componentRef.setInput('seriesHandler',handler);f.detectChanges();
  note.setValue('Draft');note.markAsDirty();note.markAsTouched();
  expect(()=>c.changeScope('series')).not.toThrow();f.detectChanges();
  expect(form.controls.note).toBe(note);expect(note.value).toBe('Approved');expect(note.pristine).toBe(true);expect(note.untouched).toBe(true);expect(form.controls.title.value).toBe('Series');
  form.controls.title.setValue('Unsaved series title');c.changeScope('series');expect(form.controls.title.value).toBe('Unsaved series title');
  note.setValue('');await c.submit();expect(handler).not.toHaveBeenCalled();expect(c.error()).toContain('invalid fields');
  c.changeScope('occurrence');f.detectChanges();expect(form.controls.title.value).toBe('Custom title');expect(note.value).toBe('Approved');expect(note.hasValidator(Validators.required)).toBe(true);expect(c.error()).toBe('');
  expect(f.nativeElement.querySelector('ngb-scheduler-recurrence-editor')).toBeNull();f.destroy();
 });
 it('keeps invalid series anchors recoverable without persisting or changing occurrence values',async()=>{
  const f=await create(jest.fn()),c=f.componentInstance;
  const series:NgbSchedulerSeries={id:'s',start:'2101-01-01T09:00',end:'2101-01-01T10:00',timeZone:'UTC',event:{title:'Series'},rule:{frequency:'daily',interval:1,count:3},gap:'skip',fold:'later'};
  const handler=jest.fn(async r=>r.series);
  f.componentRef.setInput('event',{...event,recurrence:{seriesId:'s',originalStart:'2026-12-02T09:00:00.000'}});f.componentRef.setInput('series',series);f.componentRef.setInput('seriesHandler',handler);f.detectChanges();
  c.changeScope('series');f.detectChanges();await c.submit();expect(handler).not.toHaveBeenCalled();expect(c.error()).not.toBe('');expect(c.pending()).toBe(false);
  c.changeScope('occurrence');f.detectChanges();expect(c.form.controls.start.value).toBe('2026-12-02T09:00:00.000');expect(c.error()).toBe('');expect(c.scope()).toBe('occurrence');f.destroy();
 });
 it('keeps series deletion pending and aborts on destruction without completion',async()=>{
  const f=await create(jest.fn(),'delete'),c=f.componentInstance;let resolve!:(s:void)=>void;let signal!:AbortSignal;
  const series:NgbSchedulerSeries={id:'s',start:'2026-12-01',end:'2026-12-02',timeZone:'UTC',event:{title:'Series',allDay:true},rule:{frequency:'daily',interval:1,count:5},gap:'skip',fold:'later'};
  f.componentRef.setInput('event',{...event,recurrence:{seriesId:'s',originalStart:'2026-12-02'}});f.componentRef.setInput('series',series);f.componentRef.setInput('seriesHandler',(_r:unknown,s:AbortSignal)=>{signal=s;return new Promise<void>(r=>resolve=r);});f.detectChanges();c.changeScope('series');f.detectChanges();
  const done=jest.fn(),cancel=jest.fn();c.seriesCompleted.subscribe(done);c.cancelled.subscribe(cancel);const save=c.submit();c.changeScope('occurrence');c.cancel();expect(c.scope()).toBe('series');expect(cancel).not.toHaveBeenCalled();f.destroy();expect(signal.aborted).toBe(true);resolve();await save;expect(done).not.toHaveBeenCalled();
 });
 it('rejects missing/repeated times and accepts only an explicit occurrence choice',async()=>{
  const handler=jest.fn(async request=>request.event),f=await create(handler),c=f.componentInstance;
  f.componentRef.setInput('timeZone','America/Chicago');
  c.form.patchValue({start:'2026-03-08T02:30',end:'2026-03-08T04:00'});await c.submit();expect(c.error()).toContain('does not exist');expect(handler).not.toHaveBeenCalled();
  c.form.patchValue({start:'2026-11-01T01:30',end:'2026-11-01T02:30'});await c.submit();expect(c.error()).toContain('twice');
  c.chooseTime('start','later');await c.submit();expect(handler).toHaveBeenCalledTimes(1);expect(handler.mock.calls[0][0].event).toMatchObject({start:'2026-11-01T07:30:00.000Z',end:'2026-11-01T08:30:00.000Z',timeZone:'America/Chicago'});
  c.form.controls.start.setValue('2026-11-01T01:45');await c.submit();expect(c.error()).toContain('twice');expect(handler).toHaveBeenCalledTimes(1);f.destroy();
 });
 it('preserves an unchanged exact occurrence and civil all-day dates',async()=>{
  const handler=jest.fn(async request=>request.event),f=await create(handler),c=f.componentInstance;
  const repeated={...event,start:'2026-11-01T07:30:00Z',end:'2026-11-01T08:30:00Z',timeZone:'America/Chicago'};
  f.componentRef.setInput('event',repeated);f.componentRef.setInput('timeZone','America/Chicago');
  c.form.patchValue({start:'2026-11-01T01:30',end:'2026-11-01T02:30'});await c.submit();expect(handler.mock.calls[0][0].event.start).toBe(repeated.start);
  c.form.patchValue({allDay:true,start:'2026-03-08',end:'2026-03-09'});await c.submit();expect(handler.mock.calls[1][0].event).toMatchObject({start:'2026-03-08',end:'2026-03-09'});f.destroy();
 });
 it('validates drafts before persistence and preserves the original',async()=>{
  const handler=jest.fn(async request=>request.event);const f=await create(handler);
  f.componentInstance.form.controls.end.setValue('2026-12-02T08:00');await f.componentInstance.submit();
  expect(handler).not.toHaveBeenCalled();expect(f.componentInstance.error()).toContain('end');
  f.componentInstance.form.controls.end.setValue('2026-12-02T10:00');const completed=jest.fn();f.componentInstance.completed.subscribe(completed);await f.componentInstance.submit();
  expect(handler).toHaveBeenCalledTimes(1);expect(completed.mock.calls[0][0].event.title).toBe('Updated');expect(event.title).toBe('Review');expect(handler.mock.calls[0][0].original).not.toBe(event);f.destroy();
 });
 it('keeps rejected drafts for retry and serializes requests',async()=>{
  let reject!:(error:Error)=>void;const handler=jest.fn(()=>new Promise<NgbSchedulerEvent>((_,r)=>reject=r));const f=await create(handler);
  const first=f.componentInstance.submit();await f.componentInstance.submit();expect(handler).toHaveBeenCalledTimes(1);
  const cancelled=jest.fn();f.componentInstance.cancelled.subscribe(cancelled);f.componentInstance.cancel();expect(cancelled).not.toHaveBeenCalled();
  reject(new Error('Conflict: reload the appointment.'));await first;expect(f.componentInstance.form.controls.title.value).toBe('Updated');expect(f.componentInstance.error()).toContain('Conflict');expect(f.componentInstance.pending()).toBe(false);
  handler.mockImplementation(async()=>({...event,title:'Updated'}));await f.componentInstance.submit();expect(handler).toHaveBeenCalledTimes(2);f.destroy();
 });
 it('confirms deletion only on submit and enforces the policy again',async()=>{
  const handler=jest.fn(async()=>undefined);const f=await create(handler,'delete');expect(handler).not.toHaveBeenCalled();
  f.componentRef.setInput('policy',()=> 'Read-only appointment');f.detectChanges();await f.componentInstance.submit();expect(handler).not.toHaveBeenCalled();
  f.componentRef.setInput('policy',()=>null);f.detectChanges();const done=jest.fn();f.componentInstance.completed.subscribe(done);await f.componentInstance.submit();expect(done.mock.calls[0][0].kind).toBe('delete');expect(handler).toHaveBeenCalledTimes(1);f.destroy();
 });
 it('aborts on destruction and ignores a late save result',async()=>{
  let resolve!:(event:NgbSchedulerEvent)=>void;const handler=jest.fn((_request,signal)=>new Promise<NgbSchedulerEvent>(r=>resolve=r));const f=await create(handler);
  const done=jest.fn();f.componentInstance.completed.subscribe(done);const saving=f.componentInstance.submit();const signal=handler.mock.calls[0][1];f.destroy();expect(signal.aborted).toBe(true);resolve(event);await saving;expect(done).not.toHaveBeenCalled();
 });
 it('validates exclusive all-day ends and omits original on creation',async()=>{
  const handler=jest.fn(async request=>request.event);const f=await create(handler,'create');
  f.componentInstance.form.patchValue({allDay:true,start:'2026-12-02',end:'2026-12-02'});await f.componentInstance.submit();expect(handler).not.toHaveBeenCalled();
  f.componentInstance.form.controls.end.setValue('2026-12-03');await f.componentInstance.submit();
  expect(handler.mock.calls[0][0].original).toBeUndefined();expect(handler.mock.calls[0][0].event.end).toBe('2026-12-03');f.destroy();
 });
 it('rejects saved updates that change identity',async()=>{
  const f=await create(async()=>({...event,id:'different'}));const done=jest.fn();f.componentInstance.completed.subscribe(done);await f.componentInstance.submit();expect(done).not.toHaveBeenCalled();expect(f.componentInstance.error()).toContain('ID');f.destroy();
 });
});
