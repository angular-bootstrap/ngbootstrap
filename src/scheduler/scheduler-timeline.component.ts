import { NgTemplateOutlet } from '@angular/common';
import { NgbSchedulerEventTemplateContext, NgbSchedulerEmptyTemplateContext } from './scheduler-templates';
import { TemplateRef, ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, Output, computed, signal } from '@angular/core';
import { NgbSchedulerEvent, NgbSchedulerRange } from './scheduler.types';
import { schedulerTimeline, schedulerTimelinePage } from './scheduler-timeline';

@Component({
  selector:'ngb-scheduler-timeline', standalone:true, imports:[NgTemplateOutlet], changeDetection:ChangeDetectionStrategy.OnPush,
  template: `
    <div class="axis" role="region" tabindex="0" aria-label="Scrollable timeline">
      <div class="chart" [style.min-width.rem]="model().bands.length * 5">
        <div class="headers">@for (band of model().bands; track band.start) { <span>{{band.label}}</span> }</div>
        @for (bar of visible(); track bar.event.id) {
          <button type="button" class="bar" [style.margin-inline-start.%]="bar.left * 100 / model().bands.length"
            [style.width.%]="(bar.right-bar.left)*100/model().bands.length" [style.grid-row]="bar.row+2"
            [attr.aria-label]="bar.event.title + ', ' + bar.event.start + ' – ' + bar.event.end + (ongoing.has(bar.event.id) ? ', In progress' : '')"
            (click)="activate.emit(bar.event)">@if(eventTemplate; as tpl){<ng-container [ngTemplateOutlet]="tpl" [ngTemplateOutletContext]="{$implicit:bar.event,view:range.view}" />} @else {{{bar.event.title}}} @if(ongoing.has(bar.event.id)){ · In progress }</button>
        } @empty { <p>@if(emptyTemplate; as tpl){<ng-container [ngTemplateOutlet]="tpl" [ngTemplateOutletContext]="{$implicit:range.view,reason:'events'}" />} @else {No appointments in this range.}</p> }
      </div>
    </div>
    @if(model().bars.length > 12) {
      <div class="paging"><button type="button" [disabled]="page() === 0" (click)="page.set(page()-1)">Previous appointments</button>
        <span role="status">Page {{page()+1}} of {{pages()}}</span>
        <button type="button" [disabled]="page()+1 >= pages()" (click)="page.set(page()+1)">Next appointments</button></div>
    }`,
  styles:[`
    :host { display:block; min-width:0; }
    .axis { overflow-x:auto; }
    .chart { display:grid; grid-template-columns:minmax(0,1fr); gap:.25rem 0; padding-block-end:.5rem; }
    .headers { display:flex; grid-row:1; background:var(--ngb-surface-container,#f8f9fa); }
    .headers span { flex:1 1 0; text-align:center; padding:.4rem 0; border-inline-start:1px solid var(--ngb-border-color,#dee2e6); }
    .bar { grid-column:1; text-align:start; color:var(--ngb-on-surface,#212529); background:var(--ngb-selected-bg,#e6efff);
      border:1px solid var(--ngb-border-color,#dee2e6); border-inline-start:3px solid var(--ngb-primary,#0d6efd); border-radius:var(--ngb-radius-sm,.25rem);
      min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; min-height:2rem; }
    button:focus-visible,.axis:focus-visible { outline:2px solid currentColor; outline-offset:-2px; }
    .paging { display:flex; align-items:center; gap:.5rem; flex-wrap:wrap; padding:.5rem; }
  `]
})
export class SchedulerTimelineComponent implements OnChanges {
  @Input({required:true}) range!: NgbSchedulerRange;
  @Input() eventTemplate?: TemplateRef<NgbSchedulerEventTemplateContext>;
  @Input() emptyTemplate?: TemplateRef<NgbSchedulerEmptyTemplateContext>;
  @Input() events: readonly NgbSchedulerEvent[] = [];
  @Input() hidden: readonly number[] = [];
  @Input() locale = 'en-US';
  @Input() ongoing: ReadonlySet<string> = new Set();
  @Output() activate = new EventEmitter<NgbSchedulerEvent>();
  protected readonly model = signal<ReturnType<typeof schedulerTimeline>>({bands:[],bars:[]});
  protected readonly page = signal(0);
  protected readonly pages = computed(()=>Math.ceil(this.model().bars.length/12));
  protected readonly visible = computed(()=>schedulerTimelinePage(this.model().bars,this.page()));
  ngOnChanges(changes: import('@angular/core').SimpleChanges): void {
    if (Object.keys(changes).some(key=>['range','events','hidden','locale'].includes(key))) {
      this.model.set(schedulerTimeline(this.range,this.events,this.hidden,this.locale));
      this.page.set(0);
    }
  }
}
