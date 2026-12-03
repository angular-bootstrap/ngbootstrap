import { NgbSchedulerMessages } from './scheduler-messages';
import { NgbSchedulerToolbarContext, NgbSchedulerViewDirective } from './scheduler-toolbar';
import { NgbSchedulerSeriesSplit } from './scheduler-recurrence';
import { NgbSchedulerSeriesSplitHandler, NgbSchedulerSeriesSplitPolicy, schedulerPersistSeriesSplit } from './scheduler-series-split';
import { NgbSchedulerSeriesCreation, NgbSchedulerSeriesCreationHandler, NgbSchedulerSeriesCreationPolicy, NgbSchedulerSeriesIdFactory, schedulerPersistSeriesCreation } from './scheduler-series-creation';
import { NgbSchedulerSeries } from './scheduler-recurrence';
import { NgbSchedulerSeriesMutation, NgbSchedulerSeriesMutationHandler, NgbSchedulerSeriesEditPolicy, schedulerCloneSeries, schedulerPersistSeries } from './scheduler-series-mutation';
import { schedulerTransform, schedulerTransformPlacement, schedulerSameAssignments, schedulerDropAssignments } from './scheduler-transform';
import { SchedulerEditorComponent } from './scheduler-editor.component';
import { schedulerCloneEvent, schedulerPersistMutation } from './scheduler-mutation';
import { schedulerResourceLanes, SchedulerResourceLane } from './scheduler-resources';
import { NgbSchedulerCustomView, NgbSchedulerCustomViewContext, schedulerCustomEvents, schedulerCustomRange } from './scheduler-custom-view';
import { SchedulerYearComponent } from './scheduler-year.component';
import { SchedulerTimelineComponent } from './scheduler-timeline.component';
import { schedulerEdgeScroll } from './scheduler-scroll';
import { schedulerOverflow } from './scheduler-overflow';
import { schedulerOngoing, schedulerNonBusiness } from './scheduler-emphasis';
import { schedulerConfiguredViews, schedulerViewSettings, SCHEDULER_VIEWS, SCHEDULER_VIEW_LABELS } from './scheduler-view-config';
import { AfterContentChecked, SimpleChange, contentChildren, TemplateRef, ViewChild, forwardRef, ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, OnDestroy, Output, PLATFORM_ID, SimpleChanges, NgZone, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser, NgTemplateOutlet } from '@angular/common';
import { NgbSchedulerEditorContext, NgbSchedulerEditorFormFactory, NgbSchedulerMutation, NgbSchedulerMutationKind, NgbSchedulerMutationHandler, NgbSchedulerEditPolicy, NgbSchedulerEventFactory, NgbSchedulerResource, NgbSchedulerGrouping, NgbSchedulerDataSource, NgbSchedulerEvent, NgbSchedulerRange, NgbSchedulerSlot, NgbSchedulerSlotRange, NgbSchedulerView, NgbSchedulerViewConfig } from './scheduler.types';
import { schedulerAxis, schedulerTimeMinutes } from './scheduler-axis';
import { schedulerSlotKey, schedulerSlotRange } from './scheduler-selection';
import { schedulerLayout, SchedulerPlacement, schedulerAllDayLayout, SchedulerAllDaySpan } from './scheduler-layout';
import { schedulerAddDays, schedulerCivilDate, schedulerDate, schedulerRange, schedulerValidateEvents } from './scheduler-date';

import { NgbSchedulerEventTemplateContext, NgbSchedulerSlotTemplateContext, NgbSchedulerHeaderTemplateContext, NgbSchedulerResourceTemplateContext, NgbSchedulerEmptyTemplateContext } from './scheduler-templates';

interface Day { overflow: NgbSchedulerEvent[]; nonBusiness: {top:number;height:number}[]; date: string; label: string; events: readonly NgbSchedulerEvent[]; timed: SchedulerPlacement[]; allDay: readonly NgbSchedulerEvent[]; outside: readonly NgbSchedulerEvent[] }
/** Read-only scheduling views with application-owned activation and civil slot selection. */
@Component({
  selector: 'ngb-scheduler', standalone: true, imports: [NgTemplateOutlet, forwardRef(() => NgbSchedulerComponent), SchedulerEditorComponent, SchedulerTimelineComponent, SchedulerYearComponent], changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './scheduler.component.html', styleUrl: './scheduler.component.scss',
})
export class NgbSchedulerComponent implements OnChanges, OnDestroy, AfterContentChecked {
  @Input() messages?: NgbSchedulerMessages;
  protected message(value: string): string { return this.messages?.text?.(value) ?? value; }
  /** Required, deterministic civil date. Applications choose their own initial date. */
  @Input({ required: true }) date = '';
  @Input() view: NgbSchedulerView = 'week';
  @Input() hiddenDays: readonly number[] = [];
  @Input() scrollTime?: string;
  private scrollKey = '';
  private scrollRequest = 0;
  private restoreGridFocus = false;
  private reloadScroll?: {key:string;top:number;left:number};
  @Input() timeZone = 'UTC';
  @Input() locale = 'en-US';
  @Input() weekStartsOn = 1;
  @Input() multiDayCount = 3;
  /** Consecutive aligned weeks in Multi-Week view (1–6). */
  @Input() multiWeekCount = 3;
  @Input() workDays: readonly number[] = [1, 2, 3, 4, 5];
  @Input() events: readonly NgbSchedulerEvent[] = [];
  @Input() dataSource?: NgbSchedulerDataSource;
  @Input() label = 'Schedule';
  @Input() resources: readonly NgbSchedulerResource[] = [];
  @Input() grouping?: NgbSchedulerGrouping;
  /** Hide navigation when this Scheduler is controlled by an outer workspace. */
  @Input() showToolbar = true;
  @Input() toolbarTemplate?: TemplateRef<NgbSchedulerToolbarContext>;
  protected readonly toolbarContext: NgbSchedulerToolbarContext = { $implicit: this };
  /** Open an accessible read-only dialog on event activation; disabled by default. */
  @Input() showEventPreview = false;
  /** Opt in to editing through an application-owned async persistence handler. */
  @Input() mutationHandler?:NgbSchedulerMutationHandler;
  /** Current definitions used to open a detached whole-series editing session. */
  @Input() series:readonly NgbSchedulerSeries[]=[];
  /** Opt in to explicit whole-series writes, independently of occurrence persistence. */
  @Input() seriesMutationHandler?:NgbSchedulerSeriesMutationHandler;
  @Input() seriesEditPolicy?:NgbSchedulerSeriesEditPolicy;
  @Output() seriesMutationComplete=new EventEmitter<NgbSchedulerSeriesMutation>();
  readonly persistSeries:NgbSchedulerSeriesMutationHandler=async(request,signal)=>{
    if(this.mutationPending())throw new Error('Another appointment change is pending.');
    if(!this.seriesMutationHandler)throw new Error('Series editing is no longer available.');
    const current=this.series.find(series=>series.id===request.original.id);
    if(!current || JSON.stringify(current)!==JSON.stringify(request.original))throw new Error('This series changed. Cancel and reopen it before saving.');
    this.mutationPending.set(true);
    try{const result=await schedulerPersistSeries(request,this.seriesMutationHandler,this.seriesEditPolicy,signal);return result.kind==='delete'?undefined:result.series;}finally{if(!this.mutationDestroyed)this.mutationPending.set(false);}
  };
  finishSeriesEdit(result:NgbSchedulerSeriesMutation):void {this.seriesMutationComplete.emit(result);this.mutationAnnouncement.set(result.kind==='delete'?'Series deleted.':'Series updated.');this.finishEdit();}
  /** Opt in to new-series authoring and atomic one-off conversion. */
  @Input() seriesCreationHandler?:NgbSchedulerSeriesCreationHandler;
  @Input() seriesCreationPolicy?:NgbSchedulerSeriesCreationPolicy;
  @Input() seriesIdFactory?:NgbSchedulerSeriesIdFactory;
  @Output() seriesCreated=new EventEmitter<NgbSchedulerSeriesCreation>();
  readonly persistSeriesCreation:NgbSchedulerSeriesCreationHandler=async(request,signal)=>{
    if(this.mutationPending())throw new Error('Another appointment change is pending.');
    if(!this.seriesCreationHandler)throw new Error('Series creation is no longer available.');
    if(this.series.some(item=>item.id===request.series.id))throw new Error('This series ID already exists. Choose a unique ID.');
    if(request.kind==='convert'){
      const current=this.loadedEvents.find(item=>item.id===request.original.id);
      if(!current || JSON.stringify(current)!==JSON.stringify(request.original))throw new Error('This appointment changed. Cancel and reopen it before converting.');
    }
    this.mutationPending.set(true);
    try {return (await schedulerPersistSeriesCreation(request,this.seriesCreationHandler,this.seriesCreationPolicy,signal)).series;}
    finally {if(!this.mutationDestroyed)this.mutationPending.set(false);}
  };
  finishSeriesCreation(result:NgbSchedulerSeriesCreation):void {
    this.seriesCreated.emit(result);this.mutationAnnouncement.set(result.kind==='convert'?'Appointment converted to a series.':'Series created.');this.finishEdit();
  }
  /** Atomic this-and-following updates/deletion; no separate event writes are emitted. */
  @Input() seriesSplitHandler?:NgbSchedulerSeriesSplitHandler;
  @Input() seriesSplitPolicy?:NgbSchedulerSeriesSplitPolicy;
  @Output() seriesSplitComplete=new EventEmitter<NgbSchedulerSeriesSplit>();
  readonly persistSeriesSplit:NgbSchedulerSeriesSplitHandler=async(request,signal)=>{
    if(this.mutationPending())throw new Error('Another appointment change is pending.');
    if(!this.seriesSplitHandler)throw new Error('Series splitting is no longer available.');
    const current=this.series.find(item=>item.id===request.original.id);
    if(!current || JSON.stringify(current)!==JSON.stringify(request.original))throw new Error('This series changed. Cancel and reopen it before splitting.');
    if(request.kind==='update' && this.series.some(item=>item.id===request.following.id))throw new Error('The following series ID already exists.');
    this.mutationPending.set(true);
    try{await schedulerPersistSeriesSplit(request,this.seriesSplitHandler,this.seriesSplitPolicy,signal);}
    finally{if(!this.mutationDestroyed)this.mutationPending.set(false);}
  };
  finishSeriesSplit(result:NgbSchedulerSeriesSplit):void {this.seriesSplitComplete.emit(result);this.mutationAnnouncement.set(result.kind==='delete'?'This and following appointments deleted.':'This and following appointments updated.');this.finishEdit();}
  /** External mode suppresses built-in editing actions; use submitMutation from your form. */
  @Input() editMode:'dialog'|'external'='dialog';
  @Input() editorFormFactory?:NgbSchedulerEditorFormFactory;
  @Input() eventTemplate?: TemplateRef<NgbSchedulerEventTemplateContext>;
  @Input() slotTemplate?: TemplateRef<NgbSchedulerSlotTemplateContext>;
  @Input() headerTemplate?: TemplateRef<NgbSchedulerHeaderTemplateContext>;
  @Input() resourceTemplate?: TemplateRef<NgbSchedulerResourceTemplateContext>;
  @Input() emptyTemplate?: TemplateRef<NgbSchedulerEmptyTemplateContext>;
  @Input() editorFieldsTemplate?:TemplateRef<NgbSchedulerEditorContext>;
  readonly mutationPending=signal(false);
  private externalController?:AbortController;
  private mutationDestroyed=false;
  @Input() editPolicy?:NgbSchedulerEditPolicy;
  @Input() createEvent?:NgbSchedulerEventFactory;
  /** Update application events/cache from this successful, validated result. */
  @Output() mutationComplete=new EventEmitter<NgbSchedulerMutation>();
  readonly editing=signal<{kind:NgbSchedulerMutationKind;event:NgbSchedulerEvent;series?:NgbSchedulerSeries}|null>(null);
  readonly editError=signal('');
  readonly mutationAnnouncement=signal('');
  readonly persistEdit:NgbSchedulerMutationHandler=async(request,signal)=>{
    if(this.mutationPending()) throw new Error('Another appointment change is pending.');
    if(!this.mutationHandler) throw new Error('Editing is no longer available.');
    if(request.kind!=='create'){
      const current=this.loadedEvents.find(event=>event.id===request.event.id);
      if(!current || JSON.stringify(current)!==JSON.stringify(request.original)) throw new Error('This appointment changed. Cancel and reopen it before saving.');
    }
    if(request.kind==='create' && this.loadedEvents.some(event=>event.id===request.event.id)) throw new Error('A new appointment requires a unique ID.');
    this.mutationPending.set(true);
    try {
      const result=await schedulerPersistMutation(request,this.mutationHandler,this.editPolicy,signal);
      if(result.kind==='create' && this.loadedEvents.some(event=>event.id===result.event.id)) throw new Error('The saved appointment ID already exists. Refresh before retrying.');
      return result.kind==='delete'?undefined:result.event;
    }
    finally {if(!this.mutationDestroyed)this.mutationPending.set(false);}

  };
  /** Submit an application-owned external draft. Confirm deletion explicitly; update events from mutationComplete. */
  async submitMutation(request:NgbSchedulerMutation,deleteConfirmed=false):Promise<NgbSchedulerMutation|null> {
    if(this.mutationDestroyed || this.mutationPending()) return null;
    this.editError.set('');
    if(this.editing()){this.editError.set('Close the current editor before submitting an external form.');return null;}
    if(request.kind==='delete' && !deleteConfirmed){this.editError.set('Confirm deletion before submitting.');return null;}
    const controller=this.externalController=new AbortController();
    try {
      const result=await schedulerPersistMutation(request,this.persistEdit,undefined,controller.signal);
      if(this.mutationDestroyed || controller.signal.aborted)return null;
      this.mutationComplete.emit(result);return result;
    } catch(error){if(!this.mutationDestroyed)this.editError.set(error instanceof Error?error.message:'Could not save the change.');return null;}
  }
  /** Opt-in display-zone date/time and resource drafts; pointer editing supports timed/all-day events in visible lanes. Apply explicitly to persist. */
  @Input() eventTransformEnabled=false;
  /** Default editing zone; event.timeZone takes precedence. Display timeZone is independent. */
  @Input() editorTimeZone='UTC';
  readonly transformDraft=signal<{original:NgbSchedulerEvent;event:NgbSchedulerEvent}|null>(null);
  private readonly parentScheduler:NgbSchedulerComponent|null=inject(NgbSchedulerComponent,{optional:true,skipSelf:true});
  readonly dropLaneKey=signal<string|null>(null);
  private transformPointer?:{id:number;target:HTMLElement;x:number;y:number;event:NgbSchedulerEvent;resize:boolean|'start';date:string;offset:number;lane?:string;lastTarget?:{minutes:number;lane?:string;valid:boolean}};
  private transformClick=false;
  private transformOpener?:HTMLElement;
  private restoreTransformFocus(eventId?:string):void {
    const opener=this.transformOpener;this.transformOpener=undefined;
    if(this.browser)afterNextRender(()=>{
      const saved=eventId?Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('[data-event-id]')).find(element=>element.dataset['eventId']===eventId):undefined;
      if(saved)saved.focus();
      else if(opener?.isConnected)opener.focus();
      else this.host.nativeElement.querySelector<HTMLElement>('.scheduler-toolbar button, .scheduler-viewport, .scheduler-resource-heading')?.focus();
    },{injector:this.injector});
  }
  transformPlacement(date:string):{top:number;height:number}|null {
    const draft=this.transformDraft();
    return draft && !draft.event.allDay?schedulerTransformPlacement(draft.event,date,this.axis.start,this.axis.end,this.timeZone):null;
  }
  get canTransform():boolean {return this.eventTransformEnabled && !!this.mutationHandler;}
  get canDragTransform():boolean {return (this.parentScheduler?.grouping?this.parentScheduler.canTransform:this.canTransform) && this.displayedView!=='agenda' && !this.isWeekCalendar && !this.isTimeline;}
  get transformStep():number {return this.transformDraft()?.event.allDay?1440:this.axis.interval;}
  get draftAllDaySpans():SchedulerAllDaySpan[] {
    const event=this.transformDraft()?.event;
    return event?.allDay?schedulerAllDayLayout([event],this.days().map(day=>day.date)):[];
  }
  setTransformResource(key:string,id:string,selected:boolean):void {
    const draft=this.transformDraft();if(!draft || this.mutationPending())return;
    const definition=this.resources.find(resource=>resource.key===key);
    if(!definition || !definition.items.some(item=>item.id===id)){this.editError.set('Choose a resource from the current resource list.');return;}
    const current=draft.event.resources?.[key]??[];
    const values=selected?Array.from(new Set([...current,id])):current.filter(value=>value!==id);
    this.transformDraft.set({...draft,event:{...draft.event,resources:{...draft.event.resources,[key]:values}}});this.editError.set('');
  }
  startTransform(event:NgbSchedulerEvent):void {
    if(!this.canTransform || this.mutationPending() || this.editing())return;
    this.transformOpener=this.previewOpener ?? this.host.nativeElement.ownerDocument.activeElement as HTMLElement;
    this.closeEventPreview();this.editError.set('');this.mutationAnnouncement.set('');
    afterNextRender(()=>this.host.nativeElement.querySelector<HTMLElement>('.scheduler-transform button')?.focus(),{injector:this.injector});
    this.transformDraft.set({original:schedulerCloneEvent(event),event:schedulerCloneEvent(event)});
  }
  adjustTransform(minutes:number,resize:boolean|'start'=false):void {
    const draft=this.transformDraft();if(!draft || this.mutationPending())return;
    try {this.transformDraft.set({...draft,event:schedulerTransform(draft.event,minutes,resize,this.timeZone)});this.editError.set('');}
    catch(error){this.editError.set((error as Error).message);}
  }
  cancelTransform():void {
    this.stopAutoScroll();
    if(this.mutationPending())return;
    const hadDraft=!!this.transformDraft();
    const pointer=this.transformPointer;this.transformPointer=undefined;this.dropLaneKey.set(null);
    if(pointer?.target.hasPointerCapture(pointer.id))pointer.target.releasePointerCapture(pointer.id);
    this.transformDraft.set(null);this.editError.set('');
    if(hadDraft)this.mutationAnnouncement.set('Change cancelled.');
    if(this.transformOpener)this.restoreTransformFocus();
  }
  async applyTransform():Promise<void> {
    const draft=this.transformDraft();if(!draft || !this.canTransform || this.mutationPending())return;
    if(Date.parse(draft.event.start)===Date.parse(draft.original.start) && Date.parse(draft.event.end)===Date.parse(draft.original.end) && schedulerSameAssignments(draft.event.resources,draft.original.resources)){this.cancelTransform();return;}
    const result=await this.submitMutation({kind:'update',...draft});
    if(result){this.dropLaneKey.set(null);this.transformDraft.set(null);this.mutationAnnouncement.set('Appointment updated.');this.restoreTransformFocus(result.event.id);}
  }
  private pointerTarget(x:number,y:number,allDay:boolean):{column:HTMLElement;viewport:HTMLElement;date:string;lane?:string}|null {
    const outer=this.grouping?this.host.nativeElement.querySelector<HTMLElement>('.scheduler-resource-lanes')?.getBoundingClientRect():undefined;
    if(outer && (x<outer.left || x>=outer.right || y<outer.top || y>=outer.bottom))return null;
    for(const viewport of Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('.scheduler-viewport'))){
      const bounds=viewport.getBoundingClientRect();
      if(x<bounds.left || x>=bounds.right || y<bounds.top || y>=bounds.bottom)continue;
      const row=viewport.querySelector<HTMLElement>('.scheduler-all-day')?.getBoundingClientRect();
      if(allDay && (!row || y<row.top || y>=row.bottom))continue;
      const column=Array.from(viewport.querySelectorAll<HTMLElement>('.scheduler-time-column')).find(el=>{
        const rect=el.getBoundingClientRect();return x>=rect.left && x<rect.right && (allDay || (y>=rect.top && y<rect.bottom));
      });
      if(column?.dataset['date'])return {column,viewport,date:column.dataset['date'],lane:column.closest<HTMLElement>('[data-lane-key]')?.dataset['laneKey']};
    }
    return null;
  }
  eventPointerDown(pointer:PointerEvent,event:NgbSchedulerEvent):void {
    if(this.parentScheduler?.grouping){this.parentScheduler.eventPointerDown(pointer,event);return;}
    this.transformClick=false;
    if(!this.canDragTransform || pointer.button!==0 || !pointer.isPrimary || this.mutationPending() || this.editing())return;
    const target=pointer.currentTarget as HTMLElement;
    const hit=this.pointerTarget(pointer.clientX,pointer.clientY,!!event.allDay);if(!hit)return;
    this.cancelTransform();this.transformOpener=target;
    this.transformPointer={id:pointer.pointerId,target,x:pointer.clientX,y:pointer.clientY,event:schedulerCloneEvent(event),resize:(pointer.target as HTMLElement).classList.contains('scheduler-resize-start')?'start':(pointer.target as HTMLElement).classList.contains('scheduler-resize-handle'),date:hit.date,offset:pointer.clientY-hit.column.getBoundingClientRect().top,lane:hit.lane};
    target.focus({preventScroll:true});target.setPointerCapture(pointer.pointerId);
  }
  private updateTransformAt(x:number,y:number):boolean {
    const active=this.transformPointer;if(!active)return false;
    const hit=this.pointerTarget(x,y,!!active.event.allDay);if(!hit)return false;
    // Resizing never changes resource assignments.
    if(active.resize && hit.lane!==active.lane)return false;
    const dayMinutes=(Date.parse(hit.date)-Date.parse(active.date))/60000;
    const minutes=dayMinutes+(active.event.allDay?0:Math.round((y-hit.column.getBoundingClientRect().top-active.offset)/this.settings.pixelsPerMinute/this.axis.interval)*this.axis.interval);
    const previous=active.lastTarget;
    if(previous && previous.minutes===minutes && previous.lane===hit.lane)return previous.valid;
    active.lastTarget={minutes,lane:hit.lane,valid:false};
    try {
      let event=schedulerTransform(active.event,minutes,active.resize,this.timeZone);
      if(!active.resize && hit.lane!==active.lane){
        const source=this.resourceLanes().find(lane=>lane.key===active.lane),destination=this.resourceLanes().find(lane=>lane.key===hit.lane);
        if(!source || !destination)return false;
        event=schedulerDropAssignments(event,source.assignments,destination.assignments);
      }
      active.lastTarget.valid=true;this.dropLaneKey.set(hit.lane??null);this.transformDraft.set({original:active.event,event});this.editError.set('');return true;
    }catch(error){this.editError.set((error as Error).message);this.transformDraft.set(null);return false;}
  }
  eventPointerMove(pointer:PointerEvent):void {
    if(this.parentScheduler?.grouping){this.parentScheduler.eventPointerMove(pointer);return;}
    const active=this.transformPointer;if(!active || active.id!==pointer.pointerId)return;
    if(Math.hypot(pointer.clientX-active.x,pointer.clientY-active.y)<5 && !this.transformClick)return;
    this.transformClick=true;pointer.preventDefault();
    this.pointerPosition={x:pointer.clientX,y:pointer.clientY};
    this.updateTransformAt(pointer.clientX,pointer.clientY);
    if(this.autoScrollTimer===undefined)this.zone.runOutsideAngular(()=>{this.autoScrollTimer=setInterval(()=>this.autoScroll(),40);});
  }
  eventPointerUp(pointer:PointerEvent):void {
    if(this.parentScheduler?.grouping){this.parentScheduler.eventPointerUp(pointer);return;}
    const active=this.transformPointer;if(!active || active.id!==pointer.pointerId)return;
    if(this.transformClick && !this.updateTransformAt(pointer.clientX,pointer.clientY)){const reason=this.editError();this.cancelTransform();this.editError.set(reason);return;}
    this.stopAutoScroll();this.transformPointer=undefined;
    if(active.target.hasPointerCapture(pointer.pointerId))active.target.releasePointerCapture(pointer.pointerId);
  }
  shiftTransformDay(direction:-1|1):void {
    const draft=this.transformDraft();if(!draft)return;
    const date=draft.event.allDay ? draft.event.start : schedulerCivilDate(new Date(draft.event.start),this.timeZone),dates=this.days().map(day=>day.date);
    const next=direction===1?dates.find(day=>day>date):dates.slice().reverse().find(day=>day<date);
    if(next)this.adjustTransform((Date.parse(next)-Date.parse(date))/60000);
  }
  eventPointerCancel():void {if(this.parentScheduler?.grouping){this.parentScheduler.eventPointerCancel();return;}if(this.transformPointer)this.cancelTransform();}
  transformKeydown(event:KeyboardEvent):void {
    if(event.key==='Escape' && (this.transformPointer || this.transformDraft())){event.preventDefault();event.stopPropagation();this.cancelTransform();}
  }
  private editorOpener?:HTMLElement;
  newEvent():void {
    if(!this.createEvent || !this.mutationHandler || this.editing()) return;
    try {
      const event=this.createEvent(this.displayedDate);
      schedulerValidateEvents([{...event,title:event.title || 'New appointment'}]);
      if(this.loadedEvents.some(item=>item.id===event.id)) throw new Error('A new appointment requires a unique ID.');
      this.beginEdit(event,'create');
    } catch(error){this.editError.set(error instanceof Error?error.message:'Could not create an appointment.');}
  }
  /** Open the default editor for a loaded appointment. Delete requires confirmation. */
  editEvent(event:NgbSchedulerEvent,kind:'update'|'delete'='update'):void {
    const current=this.loadedEvents.find(item=>item.id===event.id);
    if(current) this.beginEdit(current,kind);
  }
  private beginEdit(event:NgbSchedulerEvent,kind:NgbSchedulerMutationKind):void {
    if(!this.browser || !this.mutationHandler || this.editing() || this.mutationPending() || this.transformDraft()) return;
    this.editError.set('');
    try {
      const reason=this.editPolicy?.({kind,event:schedulerCloneEvent(event),...(kind==='create'?{}:{original:schedulerCloneEvent(event)})});
      if(reason){this.editError.set(reason);return;}
      const opener=this.previewOpener ?? this.host.nativeElement.ownerDocument.activeElement as HTMLElement;
      this.closeEventPreview();this.editorOpener=opener;
      const series=event.recurrence?this.series.find(series=>series.id===event.recurrence!.seriesId):undefined;
      this.editing.set({kind,event:schedulerCloneEvent(event),...(series?{series:schedulerCloneSeries(series)}:{})});
    } catch(error){this.editError.set(error instanceof Error?error.message:'This action is not available.');}
  }
  finishEdit(result?:NgbSchedulerMutation):void {
    this.editing.set(null);
    const opener=this.editorOpener;this.editorOpener=undefined;
    if(result)this.mutationComplete.emit(result);
    if(this.browser) afterNextRender(()=>{
      const saved=result && result.kind!=='delete'?Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('[data-event-id]')).find(element=>element.dataset['eventId']===result.event.id):undefined;
      if(saved)saved.focus();
      else if(opener?.isConnected)opener.focus();
      else (this.host.nativeElement.querySelector<HTMLElement>('.scheduler-toolbar button') ?? this.host.nativeElement.querySelector<HTMLElement>('.scheduler-resource-heading'))?.focus();
    },{injector:this.injector});
  }

  @ViewChild('eventDialog') private eventDialog?: ElementRef<HTMLDialogElement>;
  readonly previewEvent = signal<NgbSchedulerEvent|null>(null);
  readonly previewDateLabel = signal('');
  readonly previewResourceLabels = signal<readonly string[]>([]);
  private previewOpener?: HTMLElement;
  private previewRequest = 0;
  activateEvent(event:NgbSchedulerEvent): void {
    if(this.transformClick){this.transformClick=false;return;}
    if(this.showEventPreview || (this.mutationHandler && this.editMode==='dialog')) this.openEventPreview(event);
    this.eventActivate.emit(event);
  }
  /** Open details for an event in the currently loaded range, without emitting activation. */
  openEventPreview(event:NgbSchedulerEvent): void {
    if(!this.browser || this.editing()) return;
    const current=this.loadedEvents.find(item=>item.id===event.id);
    if(!current) return;
    const request=++this.previewRequest;
    if(!this.previewEvent()) this.previewOpener=this.host.nativeElement.ownerDocument.activeElement as HTMLElement;
    this.previewEvent.set(current);
    const format=new Intl.DateTimeFormat(this.locale,{timeZone:this.timeZone,year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
    this.previewDateLabel.set(current.allDay ? `${current.start} to ${current.end} (exclusive end) · All day` : `${format.format(new Date(current.start))} – ${format.format(new Date(current.end))} · ${this.timeZone}`);
    this.previewResourceLabels.set(Object.entries(current.resources ?? {}).map(([key,ids])=>{
      const definition=this.resources.find(resource=>resource.key===key);
      const names=Array.from(new Set(ids)).map(id=>definition?.items.find(item=>item.id===id)?.label ?? `Unknown (${id})`);
      return `${definition?.label ?? key}: ${names.length ? names.join(', ') : 'Unassigned'}`;
    }));
    afterNextRender(()=>{
      if(request!==this.previewRequest || !this.previewEvent()) return;
      const dialog=this.eventDialog?.nativeElement;
      if(dialog && !dialog.open) dialog.showModal();
      dialog?.querySelector<HTMLButtonElement>('button')?.focus();
    },{injector:this.injector});
  }
  /** Dismiss event details and restore the originating control when it still exists. */
  closeEventPreview(): void {
    ++this.previewRequest;
    const wasOpen=!!this.previewEvent();this.previewEvent.set(null);
    if(this.eventDialog?.nativeElement.open) this.eventDialog.nativeElement.close();
    const opener=this.previewOpener;this.previewOpener=undefined;
    if(wasOpen && this.browser) {
      if(opener?.isConnected) opener.focus();
      else (this.host.nativeElement.querySelector<HTMLElement>('.scheduler-toolbar button') ?? this.host.nativeElement.querySelector<HTMLElement>('.scheduler-resource-heading,.scheduler-slot[tabindex="0"]'))?.focus();
    }
  }

  readonly resourceLanes = signal<SchedulerResourceLane[]>([]);
  readonly resourcePage = signal(0);
  get resourcePageCount(): number { return Math.ceil(this.resourceLanes().length/4); }
  resourcePageChange(delta:number): void {
    if(this.transformPointer)this.cancelTransform();
    this.resourcePage.update(page=>Math.max(0,Math.min(Math.ceil(this.resourceLanes().length/4)-1,page+delta)));
    if(this.browser) afterNextRender(()=>this.host.nativeElement.querySelector<HTMLElement>('.scheduler-resource-heading')?.focus(),{injector:this.injector});
  }
  resourceSlot(slot:NgbSchedulerSlot, lane:SchedulerResourceLane): void { this.slotSelect.emit({...slot,resources:lane.assignments}); }
  resourceRange(range:NgbSchedulerSlotRange|null,lane:SchedulerResourceLane): void {
    this.slotRangeSelect.emit(range ? {start:{...range.start,resources:lane.assignments},end:{...range.end,resources:lane.assignments}} : null);
  }

  @Input() startHour = 8;
  @Input() endHour = 18;
  @Input() slotMinutes = 60;
  /** Minute-precise boundary; overrides startHour when provided. */
  @Input() startTime?: string;
  /** Exclusive boundary; accepts 24:00 and overrides endHour. */
  @Input() endTime?: string;
  /** Major interval in minutes; overrides slotMinutes. */
  @Input() slotDuration?: number;
  @Input() slotDivisions?: number;
  @Input() pixelsPerMinute = 1.5;
  @Input() showAllDay = true;
  @Input() selectionMode: 'single' | 'range' = 'single';
  @Output() slotRangeSelect = new EventEmitter<NgbSchedulerSlotRange | null>();
  readonly selectedRange = signal<NgbSchedulerSlotRange | null>(null);
  readonly rangeAnnouncement = signal('');
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly focusKey = signal<string | null>(null);
  slotFocusKey(date:string,time:string): string { return `slot:${date}:${time}`; }
  eventFocusKey(date:string,id:string): string { return `event:${date}:${id}`; }
  slotTabIndex(date:string,time:string): number { return this.focusKey() === this.slotFocusKey(date,time) || (!this.focusKey() && date === this.days()[0]?.date && time === this.slots[0]) ? 0 : -1; }
  private autoScrollTimer?: ReturnType<typeof setInterval>;
  private pointerPosition?: {x:number;y:number};
  private stopAutoScroll(): void {
    if (this.autoScrollTimer !== undefined) clearInterval(this.autoScrollTimer);
    this.autoScrollTimer=undefined; this.pointerPosition=undefined;
  }
  private updateDragAt(x:number,y:number): void {
    if (!this.drag || !this.rangeAnchor) return;
    const root=this.host.nativeElement;
    const column=Array.from(root.querySelectorAll<HTMLElement>('.scheduler-time-column')).find(el=>{const rect=el.getBoundingClientRect();return x>=rect.left && x<rect.right;});
    if (!column || !root.contains(column)) return;
    const date=column.dataset['date']; if (!date) return;
    const index=Math.max(0,Math.min(this.slots.length-1,Math.floor((y-column.getBoundingClientRect().top)/(this.axis.interval*this.settings.pixelsPerMinute))));
    this.setRange(this.rangeAnchor,{date,time:this.slots[index],timeZone:this.timeZone},false);
  }
  private autoScroll(): void {
    if ((!this.drag && !this.transformPointer) || !this.pointerPosition) return;
    const {x,y}=this.pointerPosition;
    const viewport=this.transformPointer?this.pointerTarget(x,y,!!this.transformPointer.event.allDay)?.viewport:this.host.nativeElement.querySelector<HTMLElement>('.scheduler-viewport');if(!viewport)return;
    const rect=viewport.getBoundingClientRect();
    if (x<rect.left || x>rect.right || y<rect.top || y>rect.bottom) return;
    const dx=schedulerEdgeScroll(x,rect.left,rect.right),dy=this.transformPointer?.event.allDay?0:schedulerEdgeScroll(y,rect.top,rect.bottom);
    if (!dx && !dy) return;
    viewport.scrollLeft+=dx; viewport.scrollTop+=dy;
    const header=viewport.querySelector<HTMLElement>('.scheduler-day-header')?.getBoundingClientRect().bottom ?? rect.top;
    const gutter=viewport.querySelector<HTMLElement>('.scheduler-axis')?.getBoundingClientRect();
    const rtl=getComputedStyle(viewport).direction === 'rtl';
    const left=rtl ? rect.left+2 : (gutter?.right ?? rect.left+80)+2;
    const right=rtl ? (gutter?.left ?? rect.right-80)-2 : rect.right-2;
    const pointX=Math.max(left,Math.min(right,x)),pointY=Math.max(header+2,Math.min(rect.bottom-2,y));
    if(this.transformPointer)this.updateTransformAt(pointX,pointY);
    else this.updateDragAt(pointX,pointY);
  }
  private rangeAnchor?: NgbSchedulerSlot;
  private drag?: {id: number; target: HTMLElement; previous: NgbSchedulerSlotRange | null; anchor?: NgbSchedulerSlot};
  private suppressPointerClick = false;
  /** Updates after browser rendering; never starts a server-side timer. */
  @Input() showCurrentTime = true;
  @Input() highlightOngoingEvents = false;
  @Input() maxEventColumns = 3;
  @Input() maxAllDayRows = 3;
  readonly overflowDate = signal<string | null>(null);
  readonly overflowPage = signal(0);
  private overflowTrigger?: HTMLElement;
  @Input() showBusinessHours = false;
  @Input() businessStartTime = '09:00';
  @Input() businessEndTime = '17:00';
  @Input() businessDays: readonly number[] = [1,2,3,4,5];
  readonly ongoingIds = signal<ReadonlySet<string>>(new Set());
  private updateOngoing(): void {
    if (!this.ready() || !this.settings.highlightOngoingEvents) { this.ongoingIds.set(new Set()); return; }
    const now=Date.now();
    this.ongoingIds.set(schedulerOngoing(this.loadedEvents,now,schedulerCivilDate(new Date(now),this.timeZone)));
  }
  readonly currentTime = signal<{date: string; minutes: number; label: string} | null>(null);
  private readonly zone = inject(NgZone);
  private clockTimer?: ReturnType<typeof setInterval>;
  private syncClock(): void {
    if (!this.ready()) return;
    if (this.currentView === 'custom' || this.currentView === 'year' || (!this.settings.showCurrentTime || (this.currentView === 'agenda' || this.isWeekCalendar || this.isTimeline)) && !this.settings.highlightOngoingEvents) {
      if (this.clockTimer !== undefined) clearInterval(this.clockTimer);
      this.clockTimer = undefined; this.currentTime.set(null); this.ongoingIds.set(new Set()); return;
    }
    this.updateClock();
    if (this.clockTimer === undefined) this.zone.runOutsideAngular(() => {
      this.clockTimer = setInterval(() => this.updateClock(), 30000);
    });
  }
  private updateClock(): void {
    try {
      this.updateOngoing();
      const now = new Date(Date.now());
      const parts = new Intl.DateTimeFormat('en-GB-u-hc-h23', {timeZone: this.timeZone, hour: '2-digit', minute: '2-digit'}).formatToParts(now);
      const value = (name: string) => Number(parts.find(part => part.type === name)?.value ?? 0);
      this.currentTime.set({date: schedulerCivilDate(now, this.timeZone), minutes: value('hour') * 60 + value('minute'), label: new Intl.DateTimeFormat(this.locale, {timeZone: this.timeZone, hour: 'numeric', minute: '2-digit', timeZoneName: 'short'}).format(now)});
    } catch { this.currentTime.set(null); }
  }
  readonly businessHours = signal(true);
  protected loadedEvents: readonly NgbSchedulerEvent[] = [];
  axis = schedulerAxis({startHour:8,endHour:18,slotMinutes:60,pixelsPerMinute:1.5});
  get visibleStart(): number { return this.axis.start / 60; }
  get visibleEnd(): number { return this.axis.end / 60; }
  get dayMinWidth(): number { return Math.max(150,this.settings.maxEventColumns! * 24 + 2); }
  get gridHeight(): number { return this.axis.height; }
  toggleHours(): void {
    try {
      const next = schedulerAxis(this.settings, this.businessHours());
      this.preserveViewport(next);
      this.clearRange(); this.selected.set(null); this.businessHours.update(value => !value);
      this.axis = next; this.slots = next.slots.map(slot => slot.time); this.applyEvents(this.loadedEvents);
    } catch (error) { this.error.set((error as Error).message); }
  }
  private preserveViewport(next: ReturnType<typeof schedulerAxis>): void {
    if (!this.browser) return;
    const root = this.host.nativeElement;
    const viewport = root.querySelector<HTMLElement>('.scheduler-viewport');
    if (!viewport) return;
    const oldDensity = this.axis.height / (this.axis.end - this.axis.start);
    const minute = this.axis.start + viewport.scrollTop / oldDensity;
    const left = viewport.scrollLeft;
    const active = root.ownerDocument.activeElement as HTMLElement | null;
    const column = active?.closest<HTMLElement>('.scheduler-time-column');
    const oldIndex = column && active?.classList.contains('scheduler-slot') ? Array.from(column.querySelectorAll('.scheduler-slot')).indexOf(active) : -1;
    const time = oldIndex >= 0 ? this.slots[oldIndex] : undefined;
    const date = column?.dataset['date'];
    afterNextRender(() => {
      // Do not steal focus if the user moved to another control in the meantime.
      if (time && (root.ownerDocument.activeElement === active || root.ownerDocument.activeElement === root.ownerDocument.body)) {
        const minutes = Number(time.slice(0,2))*60 + Number(time.slice(3));
        const index = Math.max(0, Math.min(next.slots.length-1, Math.floor((minutes-next.start)/next.interval)));
        const targetColumn = Array.from(root.querySelectorAll<HTMLElement>('.scheduler-time-column')).find(item => item.dataset['date'] === date) ?? root.querySelector<HTMLElement>('.scheduler-time-column');
        targetColumn?.querySelectorAll<HTMLButtonElement>('.scheduler-slot')[index]?.focus({preventScroll:true});
      }
      viewport.scrollTop = Math.max(0,(minute-next.start) * (next.height/(next.end-next.start)));
      viewport.scrollLeft = left;
    }, {injector:this.injector});
  }
  private prepareSlots(): void {
    this.axis = schedulerAxis(this.settings, !this.businessHours());
    this.slots = this.axis.slots.map(slot => slot.time);
  }
  @Output() dateChange = new EventEmitter<string>();
  @Output() viewChange = new EventEmitter<NgbSchedulerView>();
  @Output() rangeChange = new EventEmitter<NgbSchedulerRange>();
  @Output() eventActivate = new EventEmitter<NgbSchedulerEvent>();
  @Output() slotSelect = new EventEmitter<NgbSchedulerSlot>();
  readonly days = signal<Day[]>([]);
  protected readonly noVisibleEvents = computed(() => this.days().every(day => day.events.length === 0));
  readonly allDaySpans = signal<SchedulerAllDaySpan[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly selected = signal<NgbSchedulerSlot | null>(null);
  readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  @Input() customView?: NgbSchedulerCustomView;
  @Input() customViewTemplate?: TemplateRef<NgbSchedulerCustomViewContext>;
  protected customContext?: NgbSchedulerCustomViewContext;
  @Input() views: readonly (NgbSchedulerView | NgbSchedulerViewConfig)[] = SCHEDULER_VIEWS;
  private readonly viewChildren = contentChildren(NgbSchedulerViewDirective);
  private readonly declarations = computed(() => this.viewChildren().map(child => child.config()));
  private appliedDeclarations?: readonly NgbSchedulerViewConfig[];
  private pendingChanges?: SimpleChanges;
  configuredViews: NgbSchedulerViewConfig[] = schedulerConfiguredViews(SCHEDULER_VIEWS);
  settings = schedulerViewSettings(this);
  viewLabel(config: NgbSchedulerViewConfig): string { return config.label ?? this.message(SCHEDULER_VIEW_LABELS[config.type]); }
  private configureViews(): void {
    const configs = schedulerConfiguredViews(this.appliedDeclarations?.length ? this.appliedDeclarations : this.views);
    if (configs.some(config => config.type === 'custom') &&
        (!this.customViewTemplate || typeof this.customView?.range !== 'function' || typeof this.customView.navigate !== 'function')) {
      throw new Error('Provide customView with range and navigate callbacks, and a customViewTemplate.');
    }
    for (const config of configs) schedulerViewSettings(this, config.options);
    const active = configs.find(config=>config.type === this.currentView) ?? configs[0];
    this.settings = schedulerViewSettings(this,active.options); this.configuredViews = configs;
    if (this.currentView !== active.type) { this.currentView = active.type; this.viewChange.emit(active.type); }
  }
  readonly viewLabels = SCHEDULER_VIEW_LABELS;
  protected get isTimeline(): boolean { return this.currentView.startsWith('timeline-'); }
  protected get isWeekCalendar(): boolean { return this.currentView === 'month' || this.currentView === 'multi-week'; }
  protected readonly calendarWeeks = signal<{ days: Day[]; spans: SchedulerAllDaySpan[] }[]>([]);
  protected get hasDayView(): boolean { return this.configuredViews.some(view => view.type === 'day'); }

  protected openCalendarDay(date: string): void {
    if (this.parentScheduler?.grouping) { this.parentScheduler.openCalendarDay(date); return; }
    if (!this.hasDayView) return;
    if (this.currentDate !== date) { this.currentDate = date; this.dateChange.emit(date); }
    this.chooseView('day');
    if (this.browser) afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('.scheduler-view-switcher [aria-pressed="true"]')?.focus(), {injector:this.injector});
  }
  slots: string[] = [];
  range?: NgbSchedulerRange;
  private controller?: AbortController;
  private generation = 0;
  private lastRange = '';
  private eventLabels = new Map<string, string>();
  private currentDate = '';
  private currentView: NgbSchedulerView = 'week';
  get displayedDate(): string { return this.currentDate; }
  get displayedView(): NgbSchedulerView { return this.currentView; }
  readonly ready = signal(false);
  constructor() {
    afterNextRender(() => { this.ready.set(true); this.syncClock(); if (this.dataSource) this.refresh(); });
  }
  ngOnChanges(changes: SimpleChanges): void {
    this.pendingChanges = changes;
  }
  ngAfterContentChecked(): void {
    const declarations = this.declarations();
    let changes = this.pendingChanges;
    this.pendingChanges = undefined;
    if (this.appliedDeclarations !== declarations) {
      if (this.appliedDeclarations || declarations.length) {
        changes = { ...changes, views: new SimpleChange(this.appliedDeclarations, declarations, !this.appliedDeclarations) };
      }
      this.appliedDeclarations = declarations;
    }
    if (!changes) return;
    const stateKeys = Object.keys(changes).filter(key =>
      !['messages','toolbarTemplate','eventTemplate','slotTemplate','headerTemplate','resourceTemplate','emptyTemplate','editorFieldsTemplate'].includes(key));
    if (!stateKeys.length) return;
    this.cancelTransform();
    const changed = !this.range || stateKeys.some(key => key !== 'date' && key !== 'view' && key !== 'showCurrentTime') ||
      (!!changes['date'] && this.date !== this.currentDate) || (!!changes['view'] && this.view !== this.currentView);
    if (changes['date']) this.currentDate = this.date;
    if (changes['view']) this.currentView = this.view;
    try { this.configureViews(); } catch (error) { this.controller?.abort(); this.generation++; this.loading.set(false); this.error.set((error as Error).message); return; }
    if(changes['mutationHandler'] && !this.mutationHandler && this.editing()) this.finishEdit();
    if(changes['showEventPreview'] && !this.showEventPreview) this.closeEventPreview();
    const presentation = ['multiWeekCount','showEventPreview','resources','grouping','showToolbar','startTime','endTime','startHour','endHour','slotDuration','slotDivisions','slotMinutes','pixelsPerMinute','selectionMode','showAllDay','views','hiddenDays','scrollTime','highlightOngoingEvents','showBusinessHours','businessStartTime','businessEndTime','businessDays','maxEventColumns','maxAllDayRows'];
    if (changed && this.range && this.range.view === this.currentView && !this.error() && stateKeys.every(key => presentation.includes(key)) && (this.currentView === 'custom' || JSON.stringify(this.resolveRange()) === JSON.stringify(this.range))) {
      try { const next = schedulerAxis(this.settings, !this.businessHours()); this.preserveViewport(next); this.prepareSlots(); this.clearRange(); this.selected.set(null); this.applyEvents(this.loadedEvents); }
      catch (error) { this.error.set((error as Error).message); }
    } else if (changed) this.refresh();
    this.syncClock();
  }
  ngOnDestroy(): void { this.transformOpener=undefined;this.cancelTransform(); this.mutationDestroyed=true;this.externalController?.abort(); ++this.previewRequest; this.previewOpener=undefined; this.previewEvent.set(null); if(this.eventDialog?.nativeElement.open) this.eventDialog.nativeElement.close(); this.cancelDrag(); if (this.clockTimer !== undefined) clearInterval(this.clockTimer); this.generation++; this.controller?.abort(); }
  navigate(direction: -1 | 1): void {
    try {
      if (this.currentView === 'custom') {
        this.chooseDate(this.customView!.navigate(this.currentDate,direction,this.timeZone));
        return;
      }
      if (this.currentView === 'month' || this.currentView === 'timeline-month' || this.currentView === 'year') {
        const first = schedulerDate(this.currentDate);
        first.setUTCDate(1);
        if (this.currentView === 'year') first.setUTCFullYear(first.getUTCFullYear()+direction,0,1);
        else first.setUTCMonth(first.getUTCMonth() + direction);
        this.chooseDate(first.toISOString().slice(0, 10));
        return;
      }
      this.chooseDate(schedulerAddDays(this.currentDate, direction * (this.currentView === 'day' || this.currentView === 'timeline-day' ? 1 : this.currentView === 'multi-day' ? this.settings.multiDayCount : this.currentView === 'multi-week' ? 7 * this.settings.multiWeekCount! : 7))); }
    catch { this.error.set('The requested date is outside the supported range.'); }
  }
  today(): void { this.chooseDate(schedulerCivilDate(new Date(), this.timeZone)); }
  chooseDate(date: string): void {
    try { schedulerDate(date); } catch { this.error.set('Choose a valid date.'); return; }
    if (date === this.currentDate) return;
    this.currentDate = date; this.dateChange.emit(date); this.refresh();
  }
  chooseView(value: string): void {
    if (!this.configuredViews.some(config => config.type === value) || value === this.currentView) return;
    this.currentView = value as NgbSchedulerView; this.viewChange.emit(this.currentView); this.refresh(); this.syncClock();
  }
  selectSlot(date: string, time: string): void {
    if (!this.days().some(day => day.date === date) || !this.slots.includes(time)) return;
    const selection = { date, time, timeZone: this.timeZone };
    this.selected.set(selection); this.slotSelect.emit(selection);
    if (this.selectionMode === 'range') { this.rangeAnchor = selection; this.setRange(selection, selection, true); }
  }
  slotPressed(date: string, time: string): boolean {
    const range = this.selectedRange();
    if (this.selectionMode === 'range' && range) {
      const key = `${date}T${time}`; return key >= schedulerSlotKey(range.start) && key < schedulerSlotKey(range.end);
    }
    return this.selected()?.date === date && this.selected()?.time === time;
  }
  slotClick(event: MouseEvent, date: string, time: string): void {
    if (event.detail > 0 && this.suppressPointerClick) { this.suppressPointerClick = false; return; }
    if (this.selectionMode === 'range' && event.shiftKey && this.rangeAnchor) {
      this.setRange(this.rangeAnchor, {date,time,timeZone:this.timeZone}, true); return;
    }
    this.selectSlot(date,time);
  }
  private setRange(anchor: NgbSchedulerSlot, end: NgbSchedulerSlot, emit: boolean): void {
    const range = schedulerSlotRange(anchor,end,this.axis.interval,this.axis.end); this.selectedRange.set(range);
    if (emit) {
      this.rangeAnnouncement.set(`Selected ${range.start.date} ${range.start.time} to ${range.end.date} ${range.end.time}, exclusive, ${this.timeZone}`);
      this.slotRangeSelect.emit({start:{...range.start},end:{...range.end}});
    }
  }
  slotPointerDown(event: PointerEvent, date: string, time: string): void {
    this.suppressPointerClick = false;
    if (this.selectionMode !== 'range' || event.button !== 0 || !event.isPrimary || event.shiftKey) return;
    this.cancelDrag();
    const target = event.currentTarget as HTMLElement;
    this.drag = {id:event.pointerId,target,previous:this.selectedRange(),anchor:this.rangeAnchor};
    this.rangeAnchor = {date,time,timeZone:this.timeZone};
    target.setPointerCapture(event.pointerId); target.focus(); event.preventDefault();
    this.setRange(this.rangeAnchor,this.rangeAnchor,false);
  }
  slotPointerMove(event: PointerEvent): void {
    if (!this.drag || this.drag.id !== event.pointerId) return;
    this.pointerPosition={x:event.clientX,y:event.clientY}; this.updateDragAt(event.clientX,event.clientY);
    if (this.autoScrollTimer === undefined) this.zone.runOutsideAngular(()=>{this.autoScrollTimer=setInterval(()=>this.autoScroll(),40);});
  }
  slotPointerUp(event: PointerEvent): void {
    if (!this.drag || this.drag.id !== event.pointerId) return;
    this.stopAutoScroll();
    const range = this.selectedRange(); const target = this.drag.target;
    this.drag = undefined; this.suppressPointerClick = true;
    if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
    if (range) {
      this.rangeAnnouncement.set(`Selected ${range.start.date} ${range.start.time} to ${range.end.date} ${range.end.time}, exclusive, ${this.timeZone}`);
      this.slotRangeSelect.emit({start:{...range.start},end:{...range.end}});
    }
  }
  cancelDrag(): void {
    this.stopAutoScroll();
    if (!this.drag) return;
    const drag = this.drag; this.drag = undefined;
    this.selectedRange.set(drag.previous); this.rangeAnchor = drag.anchor; this.suppressPointerClick = true;
    if (drag.target.hasPointerCapture(drag.id)) drag.target.releasePointerCapture(drag.id);
  }
  private clearRange(): void {
    this.cancelDrag();
    const hadRange = this.selectedRange() !== null;
    this.rangeAnchor = undefined; this.selectedRange.set(null); this.rangeAnnouncement.set('');
    if (hadRange) this.slotRangeSelect.emit(null);
  }
  overflowItems(): readonly NgbSchedulerEvent[] { return this.days().find(day=>day.date===this.overflowDate())?.overflow ?? []; }
  openOverflow(date: string, trigger: EventTarget | null): void {
    this.overflowTrigger = trigger as HTMLElement | undefined;
    this.overflowPage.set(0); this.overflowDate.set(date);
    afterNextRender(()=>this.host.nativeElement.querySelector<HTMLElement>('.scheduler-overflow-panel button')?.focus(),{injector:this.injector});
  }
  changeOverflowPage(direction: number): void {
    this.overflowPage.update(page=>Math.max(0,Math.min(Math.ceil(this.overflowItems().length/10)-1,page+direction)));
    afterNextRender(()=>this.host.nativeElement.querySelector<HTMLElement>('.scheduler-overflow-panel .scheduler-event')?.focus(),{injector:this.injector});
  }
  closeOverflow(): void {
    this.overflowDate.set(null);
    if (this.overflowTrigger?.isConnected) this.overflowTrigger.focus();
    else this.host.nativeElement.querySelector<HTMLElement>('.scheduler-view-switcher button[aria-pressed=true]')?.focus();
  }
  eventKeydown(event: KeyboardEvent, date: string, top: number): void {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const column=Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('.scheduler-time-column')).find(el=>el.dataset['date']===date);
    if (!column) return;
    if (event.key==='ArrowLeft' || event.key==='ArrowRight') {
      event.preventDefault();
      const rtl=this.host.nativeElement.ownerDocument.defaultView?.getComputedStyle(this.host.nativeElement).direction==='rtl';
      const direction=(event.key==='ArrowRight'?1:-1)*(rtl?-1:1);
      const days=this.days(), index=days.findIndex(day=>day.date===date), next=days[index+direction];
      if (!next) return;
      const nextColumn=Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('.scheduler-time-column')).find(el=>el.dataset['date']===next.date);
      if (next.timed.length) {
        let nearest=0; for(let i=1;i<next.timed.length;i++) if(Math.abs(next.timed[i].top-top)<Math.abs(next.timed[nearest].top-top)) nearest=i;
        nextColumn?.querySelectorAll<HTMLButtonElement>('.scheduler-positioned-event')[nearest]?.focus();
      } else nextColumn?.querySelectorAll<HTMLButtonElement>('.scheduler-slot')[Math.max(0,Math.min(this.slots.length-1,Math.floor(top/this.axis.interval)))]?.focus();
      return;
    }
    if (event.key==='Escape' || event.key==='F2') {
      event.preventDefault(); const index=Math.max(0,Math.min(this.slots.length-1,Math.floor(top/this.axis.interval)));
      column.querySelectorAll<HTMLButtonElement>('.scheduler-slot')[index]?.focus(); return;
    }
    if (['ArrowUp','ArrowDown','Home','End'].includes(event.key)) {
      event.preventDefault(); const buttons=Array.from(column.querySelectorAll<HTMLButtonElement>('.scheduler-positioned-event'));
      const index=buttons.indexOf(event.currentTarget as HTMLButtonElement);
      const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:index+(event.key==='ArrowDown'?1:-1);
      buttons[Math.max(0,Math.min(buttons.length-1,next))]?.focus();
    }
  }
  slotKeydown(event: KeyboardEvent, date: string, time: string): void {
    if (event.key==='F2' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      const column=Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('.scheduler-time-column')).find(el=>el.dataset['date']===date);
      const minute=schedulerTimeMinutes(time)-this.axis.start;
      const day=this.days().find(item=>item.date===date);
      const index=day?.timed.findIndex(item=>item.top+item.height>minute) ?? -1;
      const buttons=column?.querySelectorAll<HTMLButtonElement>('.scheduler-positioned-event');
      if (buttons?.length) buttons[index<0?buttons.length-1:index]?.focus();
      else if (day?.overflow.length) this.openOverflow(date,event.currentTarget);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (this.drag) { this.cancelDrag(); return; }
      this.rangeAnchor = undefined; this.selected.set(null); this.selectedRange.set(null); this.rangeAnnouncement.set('Selection cleared');
      if (this.selectionMode === 'range') this.slotRangeSelect.emit(null);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    let dayIndex = this.days().findIndex(day => day.date === date), slotIndex = this.slots.indexOf(time);
    if (dayIndex < 0 || slotIndex < 0) return;
    event.preventDefault();
    const rtl = this.host.nativeElement.ownerDocument.defaultView?.getComputedStyle(this.host.nativeElement).direction === 'rtl';
    if (event.key === 'ArrowUp') slotIndex--; if (event.key === 'ArrowDown') slotIndex++;
    if (event.key === 'ArrowLeft') dayIndex += rtl ? 1 : -1; if (event.key === 'ArrowRight') dayIndex += rtl ? -1 : 1;
    if (event.key === 'Home') slotIndex = 0; if (event.key === 'End') slotIndex = this.slots.length - 1;
    dayIndex = Math.max(0,Math.min(this.days().length - 1,dayIndex)); slotIndex = Math.max(0,Math.min(this.slots.length - 1,slotIndex));
    const target = {date:this.days()[dayIndex].date,time:this.slots[slotIndex],timeZone:this.timeZone};
    this.host.nativeElement.querySelectorAll<HTMLElement>('.scheduler-time-column')[dayIndex]?.querySelectorAll<HTMLButtonElement>('.scheduler-slot')[slotIndex]?.focus();
    if (event.shiftKey && this.selectionMode === 'range') {
      this.rangeAnchor ??= {date,time,timeZone:this.timeZone}; this.setRange(this.rangeAnchor,target,true);
    } else this.rangeAnchor = undefined;
  }
  eventTime(event: NgbSchedulerEvent): string { return (this.eventLabels.get(event.id) ?? '') + (event.recurrence ? ' · Repeats' : ''); }
  private resolveRange(): NgbSchedulerRange {
    if (this.currentView === 'custom') return schedulerCustomRange(this.customView!,this.currentDate,this.timeZone);
    return schedulerRange(this.currentDate,this.currentView,this.timeZone,this.settings.weekStartsOn,this.settings.multiDayCount,this.settings.multiWeekCount);
  }
  refresh(): void {
    if(this.transformPointer)this.cancelTransform();
    const focused=this.host.nativeElement.ownerDocument?.activeElement;
    this.restoreGridFocus=!!focused && this.host.nativeElement.contains(focused) && (focused.classList.contains('scheduler-slot') || focused.classList.contains('scheduler-positioned-event'));
    if (this.browser) {
      const viewport = this.host.nativeElement.querySelector<HTMLElement>('.scheduler-viewport');
      if (viewport) this.reloadScroll = {key:this.scrollKey,top:viewport.scrollTop,left:viewport.scrollLeft};
    }
    this.closeEventPreview();
    this.clearRange();
    this.controller?.abort(); const generation = ++this.generation;
    this.error.set(''); this.loading.set(false); this.selected.set(null); this.days.set([]); this.allDaySpans.set([]);
    try {
      if (!['single','range'].includes(this.selectionMode)) throw new Error('selectionMode must be single or range.');
      this.configureViews();
      this.range = this.resolveRange();
      new Intl.DateTimeFormat(this.locale).format(schedulerDate(this.currentDate));
      this.prepareSlots();
      const key = JSON.stringify(this.range);
      if (key !== this.lastRange) { this.lastRange = key; this.rangeChange.emit({ ...this.range }); }
      if (this.dataSource) {
        // Remote loading is browser-only. Server markup is a deterministic loading state.
        this.loading.set(true);
        if (!this.browser || !this.ready()) return;
        const controller = this.controller = new AbortController();
        const source = this.dataSource;
        const requestedRange = { ...this.range };
        Promise.resolve().then(() => controller.signal.aborted ? [] : source(requestedRange, controller.signal)).then(events => {
          if (generation !== this.generation || controller.signal.aborted) return;
          this.applyEvents(events); this.loading.set(false);
        }).catch(() => {
          if (generation !== this.generation || controller.signal.aborted) return;
          this.loading.set(false); this.error.set('Could not load the schedule. Retry or choose another date.');
        });
      } else this.applyEvents(this.events);
    } catch (error) { this.error.set(error instanceof Error ? error.message : 'Invalid schedule configuration.'); }
  }
  private scheduleInitialScroll(): void {
    const key = `${this.currentDate}|${this.currentView}|${this.settings.scrollTime ?? ''}`;
    if (key === this.scrollKey) {
      const saved = this.reloadScroll; this.reloadScroll = undefined;
      if (this.browser && saved?.key === key) afterNextRender(() => {
        if (key !== this.scrollKey) return;
        const viewport = this.host.nativeElement.querySelector<HTMLElement>('.scheduler-viewport');
        if (viewport) { viewport.scrollTop = saved.top; viewport.scrollLeft = saved.left; }
      }, {injector:this.injector});
      return;
    }
    this.reloadScroll = undefined;
    this.scrollKey = key;
    const request = ++this.scrollRequest;
    if (!this.browser || this.currentView === 'agenda' || this.settings.scrollTime === undefined) return;
    const minute = schedulerTimeMinutes(this.settings.scrollTime);
    afterNextRender(() => {
      if (request !== this.scrollRequest) return;
      const viewport = this.host.nativeElement.querySelector<HTMLElement>('.scheduler-viewport');
      if (viewport) viewport.scrollTop = Math.max(0,(minute-this.axis.start)*this.settings.pixelsPerMinute);
    }, {injector:this.injector});
  }
  private applyEvents(events: readonly NgbSchedulerEvent[]): void {
    schedulerValidateEvents(events);
    if(this.previewEvent()) this.closeEventPreview();
    if (this.currentView === 'year') {
      this.loadedEvents = events;
      this.resourceLanes.set([]);
      return;
    }
    const lanes=schedulerResourceLanes(this.resources,this.grouping,events);
    this.resourceLanes.set(lanes);
    if(this.resourcePage()*4>=lanes.length) this.resourcePage.set(0);
    if(this.grouping) {
      this.loadedEvents=events;
      const active=this.host.nativeElement.ownerDocument?.activeElement;
      const restore=this.restoreGridFocus || (!!active && this.host.nativeElement.contains(active));
      this.restoreGridFocus=false;
      if(restore && this.browser) afterNextRender(()=>{
        if(this.host.nativeElement.ownerDocument.activeElement===this.host.nativeElement.ownerDocument.body) {
          (this.host.nativeElement.querySelector<HTMLElement>('.scheduler-resource-heading') ?? this.host.nativeElement.querySelector<HTMLElement>('.scheduler-toolbar button'))?.focus();
        }
      },{injector:this.injector});
      return;
    }
    if (this.overflowDate()) this.closeOverflow();
    this.loadedEvents = events;
    if (this.currentView === 'custom') {
      const visible = schedulerCustomEvents(events,this.range!);
      this.customContext = {
        $implicit:visible, date:this.currentDate, range:{...this.range!}, locale:this.locale,
        activate:event => { if (this.currentView === 'custom' && visible.includes(event) && this.loadedEvents === events) this.activateEvent(event); },
      };
      return;
    }
    this.updateOngoing();
    if (this.isTimeline) return;
    const range = this.range!;
    const timeFormat = new Intl.DateTimeFormat(this.locale, { timeZone: this.timeZone, hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
    this.eventLabels = new Map(events.map(event => [event.id, event.allDay ? 'All day' : `${timeFormat.format(new Date(event.start))} – ${timeFormat.format(new Date(event.end))}`]));
    const format = new Intl.DateTimeFormat(this.locale, { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
    const ordered = [...events].sort((a, b) => Number(!!b.allDay) - Number(!!a.allDay) || (a.allDay && b.allDay ? a.start.localeCompare(b.start) : Date.parse(a.start) - Date.parse(b.start)) || a.id.localeCompare(b.id));
    const civilFormat = new Intl.DateTimeFormat('en-US', { timeZone: this.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
    const projected = ordered.map(event => ({ event,
      start: event.allDay ? event.start : schedulerCivilDate(new Date(event.start), this.timeZone, civilFormat),
      last: event.allDay ? schedulerAddDays(event.end, -1) : schedulerCivilDate(new Date(Date.parse(event.end) - 1), this.timeZone, civilFormat),
    }));
    const days: Day[] = [];
    for (let date = range.start; date < range.end; date = schedulerAddDays(date, 1)) {
      if (this.currentView !== 'day' && this.settings.hiddenDays?.includes(schedulerDate(date).getUTCDay())) continue;
      if (this.currentView === 'work-week' && !this.settings.workDays.includes(schedulerDate(date).getUTCDay())) continue;
      const visible = projected.filter(item => item.start <= date && item.last >= date).map(item => item.event);
      const timed = this.isWeekCalendar ? [] : schedulerLayout(visible, date, this.timeZone, this.visibleStart, this.visibleEnd);
      const split = schedulerOverflow(timed,this.settings.pixelsPerMinute,this.settings.maxEventColumns!);
      const placed = new Set(timed.map(item => item.event.id));
      days.push({ overflow:split.hidden.map(item=>item.event), nonBusiness: this.settings.showBusinessHours ? schedulerNonBusiness(date,this.axis.start,this.axis.end,schedulerTimeMinutes(this.settings.businessStartTime!),schedulerTimeMinutes(this.settings.businessEndTime!,true),this.settings.businessDays!) : [], date, label: format.format(schedulerDate(date)), events: visible, timed:split.shown, allDay: visible.filter(e => e.allDay), outside: visible.filter(e => !e.allDay && !placed.has(e.id)) });
    }
    if (this.isWeekCalendar) {
      const width = 7 - (this.settings.hiddenDays?.length ?? 0);
      const weeks = [];
      const originals = new Map(events.map(event => [event.id, event]));
      const civilEvents = projected.map(({event,start,last}) => ({...event, allDay:true, start, end:schedulerAddDays(last,1)}));
      for (let i = 0; i < days.length; i += width) {
        const week = days.slice(i, i + width);
        const dates = week.map(day => day.date);
        const spans = schedulerAllDayLayout(civilEvents.filter(event => event.start <= dates[width-1] && event.end > dates[0]), dates);
        for (const span of spans) {
          span.event = originals.get(span.event.id)!;
          if (span.row >= 3) {
            for (const day of week.slice(span.startColumn, span.startColumn + span.columnSpan)) {
              day.overflow.push(span.event);
            }
          }
        }
        weeks.push({days:week, spans:spans.filter(span => span.row < 3)});
      }
      this.calendarWeeks.set(weeks);
      this.days.set(days);
      return;
    }
    const spans=schedulerAllDayLayout(events,days.map(day=>day.date));
    if (this.settings.showAllDay) for (const span of spans.filter(item=>item.row>=this.settings.maxAllDayRows!)) {
      for (let i=span.startColumn;i<span.startColumn+span.columnSpan;i++) if (!days[i].overflow.some(event=>event.id===span.event.id)) days[i].overflow=[...days[i].overflow,span.event];
    }
    const key=this.focusKey();
    const valid=days.some(day=>this.slots.some(time=>key===this.slotFocusKey(day.date,time)) || day.timed.some(item=>key===this.eventFocusKey(day.date,item.event.id)));
    if (!valid) {
      const active=this.host.nativeElement.ownerDocument?.activeElement;
      const restore=!!active && this.host.nativeElement.contains(active) && (active.classList.contains('scheduler-slot') || active.classList.contains('scheduler-positioned-event'));
      this.focusKey.set(null);
      if (restore && this.browser) afterNextRender(()=>{
        if (active===this.host.nativeElement.ownerDocument.activeElement || this.host.nativeElement.ownerDocument.activeElement===this.host.nativeElement.ownerDocument.body) (this.host.nativeElement.querySelector<HTMLElement>('.scheduler-slot[tabindex="0"]') ?? this.host.nativeElement.querySelector<HTMLElement>('.scheduler-view-switcher button[aria-pressed="true"]'))?.focus();
      },{injector:this.injector});
    }
    this.days.set(days); this.scheduleInitialScroll();
    if (this.restoreGridFocus && this.browser) {
      this.restoreGridFocus=false;
      afterNextRender(()=>{
        if(this.host.nativeElement.ownerDocument.activeElement===this.host.nativeElement.ownerDocument.body) (this.host.nativeElement.querySelector<HTMLElement>('.scheduler-slot[tabindex="0"],.scheduler-positioned-event[tabindex="0"]') ?? this.host.nativeElement.querySelector<HTMLElement>('.scheduler-view-switcher button[aria-pressed="true"]'))?.focus({preventScroll:true});
      },{injector:this.injector});
    }
    this.allDaySpans.set(spans.filter(item=>item.row<this.settings.maxAllDayRows!));
  }
}
