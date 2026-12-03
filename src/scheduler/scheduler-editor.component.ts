import { NgbSchedulerMessages } from './scheduler-messages';
import { NgbSchedulerSeriesSplit, ngbSchedulerSplitSeries } from './scheduler-recurrence';
import { NgbSchedulerSeriesSplitHandler, schedulerPersistSeriesSplit } from './scheduler-series-split';
import { NgbSchedulerSeriesCreation, NgbSchedulerSeriesCreationHandler, NgbSchedulerSeriesIdFactory, schedulerPersistSeriesCreation } from './scheduler-series-creation';
import { NgbSchedulerSeries } from './scheduler-recurrence';
import { NgbSchedulerRecurrenceEditorComponent } from './scheduler-recurrence-editor.component';
import { NgbSchedulerSeriesMutation, NgbSchedulerSeriesMutationHandler, schedulerCloneSeries, schedulerPersistSeries } from './scheduler-series-mutation';
import { ngbSchedulerLocalTime, ngbSchedulerInstant, NgbSchedulerTimeChoice } from './scheduler-timezone';
import { schedulerCloneEvent, schedulerPersistMutation } from './scheduler-mutation';
import { NgTemplateOutlet } from '@angular/common';
import { afterNextRender, ChangeDetectorRef, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild, TemplateRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { schedulerValidateEvents } from './scheduler-date';
import { NgbSchedulerEditorContext, NgbSchedulerEditorForm, NgbSchedulerEditorFormFactory, NgbSchedulerEditPolicy, NgbSchedulerEvent, NgbSchedulerMutation, NgbSchedulerMutationHandler, NgbSchedulerMutationKind } from './scheduler.types';

/** Internal default editor; public configuration is exposed by NgbSchedulerComponent. */
@Component({
 selector:'ngb-scheduler-editor',standalone:true,imports:[ReactiveFormsModule,NgTemplateOutlet,NgbSchedulerRecurrenceEditorComponent],changeDetection:ChangeDetectionStrategy.OnPush,
 template:`<dialog #dialog [attr.aria-label]="message('Appointment editor')" (cancel)="$event.preventDefault(); cancel()">
 <h2>{{message(kind === 'delete' ? (scope()==='following' ? 'Delete this and following' : scope()==='series' ? 'Delete series' : 'Delete appointment') : kind === 'create' ? 'New appointment' : 'Edit appointment')}}</h2>
 @if(event.recurrence){
 @if(series && (seriesHandler || splitHandler)){<label>{{message('Change scope')}} <select [value]="scope()" [disabled]="pending()" (change)="changeScope($any($event.target).value); $any($event.target).value=scope()"><option value="occurrence">{{message('This occurrence')}}</option>@if(seriesHandler){<option value="series">{{message('Entire series')}}</option>}@if(splitHandler && (kind==='delete' || seriesIdFactory)){<option value="following">{{message('This and following')}}</option>}</select></label><p>{{message('Changing scope discards unsaved field changes. Entire series uses its original anchor. This and following starts at this occurrence’s original date, even if it was moved.')}}</p>}
 @else{<p>{{message('This occurrence only. Entire-series editing is not configured.')}}</p>}}
 @if(kind === 'delete'){
   @if(scope()==='following'){<p>{{message('Delete this and all following occurrences? Earlier occurrences are kept. This cannot be undone by the Scheduler.')}}</p>} @else if(scope()==='series'){<p>Delete the entire series “{{series!.event.title}}” and all its exceptions? This cannot be undone by the Scheduler.</p>} @else {
   <p>Delete “{{event.title}}”? This cannot be undone by the Scheduler.</p>
   <p>{{event.start}} – {{event.end}}{{event.allDay ? ' (exclusive end)' : ''}}</p>}
 } @else {
 <form [formGroup]="form" (ngSubmit)="submit()">
 <fieldset [disabled]="pending()">
 @if(!event.recurrence && creationHandler && seriesIdFactory){
 <label class="check"><input type="checkbox" [checked]="repeating()" (change)="setRepeating($any($event.target).checked); $any($event.target).checked=repeating()" /> {{message('Repeat appointment')}}</label>
 @if(repeating()){<p>{{kind==='create' ? 'Save creates a series without first saving a one-off appointment.' : 'Save replaces this one-off appointment with a series in one transaction.'}}</p>}}

 @if(fieldsTemplate && scope()==='occurrence' && !repeating()){<ng-container [ngTemplateOutlet]="fieldsTemplate" [ngTemplateOutletContext]="{$implicit:form,event:event,kind:kind}" />} @else {
 <label>{{message('Title')}} <input formControlName="title" required [attr.aria-invalid]="form.controls.title.touched && form.controls.title.invalid" /></label>
 <label>{{message('Description')}} <textarea formControlName="description" rows="3"></textarea></label>
 <label class="check"><input type="checkbox" formControlName="allDay" (change)="changeAllDay()" /> {{message('All-day appointment')}}</label>
 <p>{{form.controls.allDay.value ? 'Dates use an exclusive end: a one-day appointment ends on the following date.' : 'Editing timezone: ' + effectiveZone + (repeating() || scope()!=='occurrence' ? '. DST policies below govern missing and repeated times.' : '. Repeated times require a choice; missing times cannot be saved.')}}</p>
 <label>Start {{form.controls.allDay.value ? 'date' : '(' + effectiveZone + ')'}} <input [type]="form.controls.allDay.value ? 'date' : 'datetime-local'" step="0.001" formControlName="start" required /></label>
 <label>End {{form.controls.allDay.value ? 'date (exclusive)' : '(' + effectiveZone + ')'}} <input [type]="form.controls.allDay.value ? 'date' : 'datetime-local'" step="0.001" formControlName="end" required /></label>
 }
 @if(!form.controls.allDay.value && scope()==='occurrence' && !repeating()){
 <label>{{message('Start repeated-time choice')}} <select [value]="timeChoice('start')" (change)="chooseTime('start',$any($event.target).value)"><option value="reject">{{message('Require a choice if repeated')}}</option><option value="earlier">{{message('Earlier occurrence')}}</option><option value="later">{{message('Later occurrence')}}</option></select></label>
 <label>{{message('End repeated-time choice')}} <select [value]="timeChoice('end')" (change)="chooseTime('end',$any($event.target).value)"><option value="reject">{{message('Require a choice if repeated')}}</option><option value="earlier">{{message('Earlier occurrence')}}</option><option value="later">{{message('Later occurrence')}}</option></select></label>
 }
 @if(scope()!=='occurrence' && series || repeating()){
 <ngb-scheduler-recurrence-editor [messages]="messages" [rule]="repeating() ? initialRule : scope()==='following' ? followingDraft!.rule : series!.rule" />
 <label>{{message('DST missing-time policy')}} <select [value]="gap" (change)="gap=$any($event.target).value"><option value="skip">{{message('Skip occurrence')}}</option><option value="reject">{{message('Reject expansion')}}</option></select></label>
 <label>{{message('DST repeated-time policy')}} <select [value]="fold" (change)="fold=$any($event.target).value"><option value="earlier">{{message('Earlier occurrence')}}</option><option value="later">{{message('Later occurrence')}}</option><option value="reject">{{message('Reject expansion')}}</option></select></label>
 @if(!repeating()){<label class="check"><input type="checkbox" [checked]="resetExceptions" (change)="resetExceptions=$any($event.target).checked" /> {{message('Reset cancelled and modified occurrences')}}</label>
 <p>{{message('Exceptions in the selected scope are preserved unless reset is checked.')}}</p>}
 <p>{{message('Save validates the current repeat controls; Apply rule is optional.')}}</p>
 }
 </fieldset>
 @if(error()){<p role="alert">{{message(error())}}</p>}
 <div class="actions"><button type="button" [disabled]="pending()" (click)="cancel()">{{message('Cancel')}}</button><button type="submit" [disabled]="pending()">{{message(pending() ? 'Saving…' : 'Save')}}</button></div>
 </form>
 }
 @if(kind === 'delete'){
 @if(error()){<p role="alert">{{message(error())}}</p>}
 <div class="actions"><button type="button" [disabled]="pending()" (click)="cancel()">{{message('Keep appointment')}}</button><button type="button" [disabled]="pending()" (click)="submit()">{{message(pending() ? 'Deleting…' : scope()==='following'?'Confirm delete this and following':scope()==='series'?'Confirm delete series':'Confirm delete')}}</button></div>
 }
 <p role="status">{{message(pending() ? 'Request in progress. Please wait before closing.' : '')}}</p>
 </dialog>`,
 styles:[`
 dialog{box-sizing:border-box;width:min(38rem,calc(100% - 2rem));max-height:calc(100dvh - 2rem);overflow:auto;padding:1.25rem;color:var(--ngb-on-surface,#212529);background:var(--ngb-surface,#fff);border:1px solid var(--ngb-border-color,#dee2e6);border-radius:var(--ngb-radius-lg,.5rem);font:inherit}
 dialog::backdrop{background:rgba(0,0,0,.5)}h2{font-size:1.25rem;margin-top:0}fieldset{border:0;padding:0;margin:0;min-width:0}label{display:grid;gap:.3rem;margin-bottom:1rem}.check{display:flex;align-items:center;gap:.5rem}input,textarea,select,button{font:inherit;color:inherit;background:var(--ngb-surface,#fff);border:1px solid var(--ngb-border-color,#dee2e6);border-radius:var(--ngb-radius-sm,.25rem);padding:.5rem;min-height:40px;box-sizing:border-box;min-width:0}input[type=checkbox]{min-height:24px;min-width:24px}button{cursor:pointer}button:disabled{opacity:var(--ngb-disabled-opacity,.65)}input:focus-visible,textarea:focus-visible,select:focus-visible,button:focus-visible{outline:2px solid var(--ngb-on-surface,#212529);outline-offset:2px}.actions{display:flex;justify-content:flex-end;gap:.5rem}[role=alert]{border-inline-start:3px solid var(--ngb-danger,#dc3545);padding:.5rem}p{overflow-wrap:anywhere}
 `],
})
export class SchedulerEditorComponent implements OnDestroy {
  @Input() messages?: NgbSchedulerMessages;
  protected message(value: string): string { return this.messages?.text?.(value) ?? value; }
 @Input({required:true}) event!:NgbSchedulerEvent;
 @Input({required:true}) kind!:NgbSchedulerMutationKind;
 @Input({required:true}) handler!:NgbSchedulerMutationHandler;
 @Input() formFactory?:NgbSchedulerEditorFormFactory;
 @Input() fieldsTemplate?:TemplateRef<NgbSchedulerEditorContext>;
 @Input() timeZone='UTC';
 @Input() series?:NgbSchedulerSeries;
 @Input() seriesHandler?:NgbSchedulerSeriesMutationHandler;
 @Input() creationHandler?:NgbSchedulerSeriesCreationHandler;
 @Input() seriesIdFactory?:NgbSchedulerSeriesIdFactory;
 @Output() seriesCreated=new EventEmitter<NgbSchedulerSeriesCreation>();
 readonly repeating=signal(false);
 readonly initialRule:NgbSchedulerSeries['rule']={frequency:'daily',interval:1,count:8};
 private allocatedSeriesId?:string;
 setRepeating(enabled:boolean):void {
  if(this.pending() || this.kind==='delete' || this.event.recurrence || !this.creationHandler || !this.seriesIdFactory)return;
  this.error.set('');
  if(enabled){
   try {
    if(!this.allocatedSeriesId){const id=this.seriesIdFactory(schedulerCloneEvent(this.event));if(typeof id!=='string'||!id.trim())throw new Error('Provide a nonempty series ID.');this.allocatedSeriesId=id;}
    this.gap='reject';this.fold='reject';
   }catch(error){this.error.set((error as Error).message);return;}
  }
  this.repeating.set(enabled);
 }
 @Output() seriesCompleted=new EventEmitter<NgbSchedulerSeriesMutation>();
 @ViewChild(NgbSchedulerRecurrenceEditorComponent) private recurrenceEditor?:NgbSchedulerRecurrenceEditorComponent;
 readonly scope=signal<'occurrence'|'series'|'following'>('occurrence');
 @Input() splitHandler?:NgbSchedulerSeriesSplitHandler;
 @Output() seriesSplitCompleted=new EventEmitter<NgbSchedulerSeriesSplit>();
 followingDraft?:NgbSchedulerSeries;
 private followingId?:string;
 gap:NgbSchedulerSeries['gap']='skip';fold:NgbSchedulerSeries['fold']='later';resetExceptions=false;
 get effectiveZone():string {return this.scope()!=='occurrence'?this.series!.timeZone:this.timeZone;}
 private initialFormValue?:ReturnType<NgbSchedulerEditorForm['getRawValue']>;
 changeScope(scope:'occurrence'|'series'|'following'):void {
  if(this.pending() || this.scope()===scope || !['occurrence','series','following'].includes(scope) || scope==='series' && (!this.series || !this.seriesHandler) || scope==='following' && (!this.series || !this.splitHandler || !this.event.recurrence))return;
  try {
   let selected=this.series;
   if(scope==='following' && this.series && this.event.recurrence){
    if(this.kind!=='delete' && !this.followingId){if(!this.seriesIdFactory)throw new Error('Configure a unique series ID factory.');this.followingId=this.seriesIdFactory(schedulerCloneEvent(this.event));}
    const split=ngbSchedulerSplitSeries(this.series,this.event.recurrence.originalStart,this.kind==='delete'?null:this.followingId!);
    this.followingDraft=split.kind==='update'?split.following:undefined;selected=this.followingDraft??this.series;
   }
   const initial=this.initialFormValue ?? this.form.getRawValue();
   const value=scope!=='occurrence' && selected ? {...initial,title:selected.event.title,description:selected.event.description??'',allDay:!!selected.event.allDay,start:selected.start,end:selected.end} : initial;
   this.form.reset(value);this.scope.set(scope);this.error.set('');this.choices={};this.resetExceptions=false;
   if(scope!=='occurrence' && selected){this.gap=selected.gap;this.fold=selected.fold;}
  }catch(error){this.error.set((error as Error).message);}
 }

 @Input() policy?:NgbSchedulerEditPolicy;
 @Output() completed=new EventEmitter<NgbSchedulerMutation>();
 @Output() cancelled=new EventEmitter<void>();
 @ViewChild('dialog') private dialog?:ElementRef<HTMLDialogElement>;
 private readonly changeDetector=inject(ChangeDetectorRef);
 private initializationFailed=false;
 private readonly host=inject<ElementRef<HTMLElement>>(ElementRef);
 readonly pending=signal(false);readonly error=signal('');
 form:NgbSchedulerEditorForm=new FormGroup({title:new FormControl('',{nonNullable:true,validators:[Validators.required]}),description:new FormControl('',{nonNullable:true}),allDay:new FormControl(false,{nonNullable:true}),start:new FormControl('',{nonNullable:true,validators:[Validators.required]}),end:new FormControl('',{nonNullable:true,validators:[Validators.required]})});
 private controller?:AbortController;private destroyed=false;
 constructor(){afterNextRender(()=>{
   const e=this.event;
   if(this.formFactory) {
     try {
       const candidate=this.formFactory(schedulerCloneEvent(e));
       if(!(candidate instanceof FormGroup) || ['title','description','start','end'].some(key=>typeof candidate.get(key)?.value!=='string') || typeof candidate.get('allDay')?.value!=='boolean') throw new Error('Invalid controls');
       this.form=candidate;
     } catch {this.initializationFailed=true;this.error.set('Could not initialize the custom form. Cancel and check the form factory.');}
   } else {try {this.form.setValue({title:e.title,description:e.description ?? '',allDay:!!e.allDay,start:this.fieldTime(e.start,!!e.allDay),end:this.fieldTime(e.end,!!e.allDay)});}catch(error){this.initializationFailed=true;this.error.set((error as Error).message);}}
   this.initialFormValue=this.form.getRawValue();
   this.changeDetector.markForCheck();
   this.dialog?.nativeElement.showModal();
   this.host.nativeElement.querySelector<HTMLElement>(this.kind==='delete' ? 'button' : 'input')?.focus();
 });}
 private fieldTime(value:string,allDay:boolean):string {return allDay ? value : ngbSchedulerLocalTime(value,this.effectiveZone);}
 private choices:Partial<Record<'start'|'end',{local:string;choice:NgbSchedulerTimeChoice}>>={};
 timeChoice(field:'start'|'end'):NgbSchedulerTimeChoice {const selected=this.choices[field];return selected?.local===this.form.controls[field].value?selected.choice:'reject';}
 chooseTime(field:'start'|'end',choice:NgbSchedulerTimeChoice):void {this.choices[field]={local:this.form.controls[field].value,choice};}
 private instant(field:'start'|'end',local:string):string {
   const selected=this.choices[field],choice=selected?.local===local?selected.choice:'reject';
   // Keep an unchanged exact occurrence, including its offset/milliseconds, across a fold.
   const normalized=Number.isFinite(Date.parse(local+'Z'))?new Date(local+'Z').toISOString().slice(0,-1):'';
   if(!this.event.allDay && choice==='reject' && normalized.startsWith(local) && normalized===this.fieldTime(this.event[field],false))return this.event[field];
   try{return ngbSchedulerInstant(local,this.timeZone,choice);}catch(error){throw Object.assign(new Error(`${field==='start'?'Start':'End'}: ${(error as Error).message}`),{cause:error});}
 }
 changeAllDay():void {
   const allDay=this.form.controls.allDay.value;
   for(const key of ['start','end'] as const){const c=this.form.controls[key];c.setValue(allDay ? c.value.slice(0,10) : c.value+'T00:00:00.000');}
 }
 cancel():void {if(!this.pending()) this.cancelled.emit();}
 async submit():Promise<void> {
   if(this.pending() || this.destroyed || this.initializationFailed) return;
   this.error.set('');this.form.markAllAsTouched();
   if(this.repeating()){await this.submitCreation();return;}
   if(this.scope()==='following'){await this.submitSplit();return;}
   if(this.scope()==='series'){await this.submitSeries();return;}
   let draft=schedulerCloneEvent(this.event);
   try {
     if(this.kind!=='delete'){
       if(this.form.invalid || this.form.pending) throw new Error('Correct the invalid fields before saving.');
       const value=this.form.getRawValue();
       draft={...draft,title:value.title.trim(),description:value.description,allDay:value.allDay,start:value.allDay?value.start:this.instant('start',value.start),end:value.allDay?value.end:this.instant('end',value.end),...(!value.allDay && (this.timeZone!=='UTC' || this.event.timeZone)?{timeZone:this.timeZone}:{})};
       schedulerValidateEvents([draft]);
     }
     const request:NgbSchedulerMutation={kind:this.kind,event:schedulerCloneEvent(draft),...(this.kind==='create'?{}:{original:schedulerCloneEvent(this.event)})};
     this.pending.set(true);const controller=this.controller=new AbortController();
     const result=await schedulerPersistMutation(request,this.handler,this.policy,controller.signal);
     if(!this.destroyed && !controller.signal.aborted) this.completed.emit(result);
   } catch(error) {if(!this.destroyed) this.error.set(error instanceof Error ? error.message : 'Could not save the change. Try again.');}
   finally {if(!this.destroyed) this.pending.set(false);}
 }
 private async submitCreation():Promise<void> {
  if(!this.creationHandler || !this.allocatedSeriesId || this.event.recurrence || this.kind==='delete')return;
  try {
   if(this.form.invalid || this.form.pending)throw new Error('Correct the invalid fields before saving.');
   const value=this.form.getRawValue();
   const {id: _id,start: _start,end: _end,recurrence: _recurrence,timeZone: _zone,...metadata}=schedulerCloneEvent(this.event);
   const series:NgbSchedulerSeries={id:this.allocatedSeriesId,start:value.start,end:value.end,timeZone:this.timeZone,event:{...metadata,title:value.title.trim(),description:value.description,allDay:value.allDay},rule:this.recurrenceEditor!.getRule(),gap:this.gap,fold:this.fold};
   const request:NgbSchedulerSeriesCreation=this.kind==='create'?{kind:'create',series}:{kind:'convert',series,original:schedulerCloneEvent(this.event)};
   this.pending.set(true);const controller=this.controller=new AbortController();
   const result=await schedulerPersistSeriesCreation(request,this.creationHandler,undefined,controller.signal);
   if(!this.destroyed && !controller.signal.aborted)this.seriesCreated.emit(result);
  }catch(error){if(!this.destroyed)this.error.set((error as Error).message);}finally{if(!this.destroyed)this.pending.set(false);}
 }
 private async submitSplit():Promise<void> {
  if(!this.series || !this.splitHandler || !this.event.recurrence)return;
  try {
   if(this.kind!=='delete' && (this.form.invalid || this.form.pending))throw new Error('Correct the invalid fields before saving.');
   const value=this.form.getRawValue();
   const changes=this.kind==='delete'?{}:{start:value.start,end:value.end,event:{...this.series.event,title:value.title.trim(),description:value.description,allDay:value.allDay},rule:this.recurrenceEditor!.getRule(),gap:this.gap,fold:this.fold};
   const request=ngbSchedulerSplitSeries(this.series,this.event.recurrence.originalStart,this.kind==='delete'?null:this.followingId!,changes,this.resetExceptions);
   this.pending.set(true);const controller=this.controller=new AbortController();
   const result=await schedulerPersistSeriesSplit(request,this.splitHandler,undefined,controller.signal);
   if(!this.destroyed && !controller.signal.aborted)this.seriesSplitCompleted.emit(result);
  }catch(error){if(!this.destroyed)this.error.set((error as Error).message);}finally{if(!this.destroyed)this.pending.set(false);}
 }
 private async submitSeries():Promise<void> {
  if(!this.series || !this.seriesHandler || !this.event.recurrence)return;
  try {
   const original=schedulerCloneSeries(this.series),value=this.form.getRawValue();
   if(this.kind!=='delete' && (this.form.invalid || this.form.pending))throw new Error('Correct the invalid fields before saving.');
   const series=this.kind==='delete'?original:{...original,start:value.start,end:value.end,event:{...original.event,title:value.title.trim(),description:value.description,allDay:value.allDay},rule:this.recurrenceEditor!.getRule(),gap:this.gap,fold:this.fold,...(this.resetExceptions?{exceptions:[]}:{})};
   const request:NgbSchedulerSeriesMutation={kind:this.kind==='delete'?'delete':'update',series,original,occurrence:{...this.event.recurrence}};
   this.pending.set(true);const controller=this.controller=new AbortController();
   const result=await schedulerPersistSeries(request,this.seriesHandler,undefined,controller.signal);
   if(!this.destroyed && !controller.signal.aborted)this.seriesCompleted.emit(result);
  }catch(error){if(!this.destroyed)this.error.set((error as Error).message);}finally{if(!this.destroyed)this.pending.set(false);}
 }
 ngOnDestroy():void {this.destroyed=true;this.controller?.abort();if(this.dialog?.nativeElement.open)this.dialog.nativeElement.close();}
}
