import { NgbSchedulerMessages } from './scheduler-messages';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, OnChanges, SimpleChanges, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgbSchedulerRecurrenceRule, ngbSchedulerValidateRecurrence } from './scheduler-recurrence';
/** Standalone rule authoring. Emits valid detached rules only; the application owns saving the series. */
@Component({selector:'ngb-scheduler-recurrence-editor',standalone:true,imports:[FormsModule],changeDetection:ChangeDetectionStrategy.OnPush,
 template:`<fieldset><legend>{{message('Repeat appointment')}}</legend>
 <label>{{message('Frequency')}} <select [(ngModel)]="frequency" [ngModelOptions]="{standalone:true}"><option value="daily">{{message('Daily')}}</option><option value="weekly">{{message('Weekly')}}</option><option value="monthly">{{message('Monthly')}}</option><option value="yearly">{{message('Yearly')}}</option></select></label>
 <label>{{message('Every')}} <input type="number" min="1" max="366" [(ngModel)]="interval" [ngModelOptions]="{standalone:true}" /> {{message('interval(s)')}}</label>
 @if(frequency==='weekly'){<fieldset><legend>{{message('Weekdays')}}</legend>@for(day of days;track $index){<label class="weekday"><input type="checkbox" [checked]="weekdays.includes($index)" (change)="toggle($index,$any($event.target).checked)" />{{message(day)}}</label>}</fieldset>}
 @if(frequency==='monthly'||frequency==='yearly'){
 <label>{{message('Pattern')}} <select [(ngModel)]="pattern" [ngModelOptions]="{standalone:true}"><option value="date">{{message('Anchor day of month')}}</option><option value="ordinal">{{message('Ordinal weekday')}}</option></select></label>
 @if(pattern==='ordinal'){<label>{{message('Position')}} <select [(ngModel)]="position" [ngModelOptions]="{standalone:true}">@for(n of [1,2,3,4,5,-1];track n){<option [ngValue]="n">{{n===-1?'Last':n}}</option>}</select></label><label>{{message('Weekday')}} <select [(ngModel)]="weekday" [ngModelOptions]="{standalone:true}">@for(day of days;track $index){<option [ngValue]="$index">{{message(day)}}</option>}</select></label>}}
 <label>{{message('Ends')}} <select [(ngModel)]="ending" [ngModelOptions]="{standalone:true}"><option value="never">{{message('No end')}}</option><option value="count">{{message('After count')}}</option><option value="until">{{message('On date')}}</option></select></label>
 @if(ending==='count'){<label>{{message('Occurrence count')}} <input type="number" min="1" max="10000" [(ngModel)]="count" [ngModelOptions]="{standalone:true}" /></label>}
 @if(ending==='until'){<label>{{message('Last local date (inclusive)')}} <input type="date" [(ngModel)]="until" [ngModelOptions]="{standalone:true}" /></label>}
 <button type="button" (click)="apply()">{{message('Apply rule')}}</button><p role="alert">{{message(error())}}</p><p role="status">{{summary()}}</p>
 </fieldset>`,styles:[`fieldset{border:1px solid var(--ngb-border-color,#dee2e6);border-radius:var(--ngb-radius-md,.375rem);padding:1rem;color:var(--ngb-on-surface,#212529);background:var(--ngb-surface,#fff)}legend{font-size:1rem}label{display:block;margin-bottom:.75rem}.weekday{display:inline-flex;gap:.3rem;margin-inline-end:1rem}input,select,button{font:inherit;color:inherit;background:var(--ngb-surface,#fff);border:1px solid var(--ngb-border-color,#dee2e6);border-radius:var(--ngb-radius-sm,.25rem);padding:.4rem;min-height:36px}input[type=checkbox]{min-height:24px;min-width:24px}input:focus-visible,select:focus-visible,button:focus-visible{outline:2px solid var(--ngb-on-surface,#212529);outline-offset:2px}`]})
export class NgbSchedulerRecurrenceEditorComponent implements OnChanges {
  @Input() messages?: NgbSchedulerMessages;
  protected message(value: string): string { return this.messages?.text?.(value) ?? value; }
 @Input() rule:NgbSchedulerRecurrenceRule={frequency:'weekly',interval:1,weekdays:[1],count:8};
 @Output() ruleChange=new EventEmitter<NgbSchedulerRecurrenceRule>();
 readonly days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 frequency:NgbSchedulerRecurrenceRule['frequency']='weekly';interval=1;weekdays:number[]=[1];pattern='date';position=1;weekday=1;ending='count';count=8;until='';
 readonly error=signal('');readonly summary=signal('');
 ngOnChanges(changes: SimpleChanges):void {if (!changes['rule']) return;const r=this.rule;this.frequency=r.frequency;this.interval=r.interval;this.weekdays=[...(r.weekdays??[])];this.pattern=r.ordinal?'ordinal':'date';this.position=r.ordinal?.position??1;this.weekday=r.ordinal?.weekday??1;this.ending=r.count!==undefined?'count':r.until?'until':'never';this.count=r.count??8;this.until=r.until??'';}
 toggle(day:number,checked:boolean):void {this.weekdays=checked?[...new Set([...this.weekdays,day])]:this.weekdays.filter(d=>d!==day);}
 /** Validate current draft controls without committing them. */
 getRule():NgbSchedulerRecurrenceRule {
  const rule:NgbSchedulerRecurrenceRule={frequency:this.frequency,interval:this.interval,...(this.frequency==='weekly'?{weekdays:[...this.weekdays].sort()}:{}) ,...(['monthly','yearly'].includes(this.frequency)&&this.pattern==='ordinal'?{ordinal:{weekday:this.weekday,position:this.position as 1|2|3|4|5|-1}}:{}),...(this.ending==='count'?{count:this.count}:this.ending==='until'?{until:this.until}:{})};
  ngbSchedulerValidateRecurrence(rule);return rule;
 }
 apply():void {
  try{const rule=this.getRule();this.error.set('');const unit={daily:'day',weekly:'week',monthly:'month',yearly:'year'}[rule.frequency];const fallback = `Every ${rule.interval} ${unit}${rule.interval===1?'':'s'}${rule.weekdays?' on '+rule.weekdays.map(day=>this.days[day]).join(', '):rule.ordinal?' on '+(rule.ordinal.position===-1?'last':rule.ordinal.position)+' '+this.days[rule.ordinal.weekday]:' on the anchor date'}${rule.count?`, ${rule.count} occurrences`:rule.until?`, through ${rule.until}`:', no end'}.`;this.summary.set(this.messages?.recurrenceSummary?.(rule,fallback) ?? fallback);this.ruleChange.emit(rule);}catch(error){this.error.set((error as Error).message);}
 }
}
