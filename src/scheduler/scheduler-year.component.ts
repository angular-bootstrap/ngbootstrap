import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, output, signal } from '@angular/core';
import { NgbSchedulerEvent, NgbSchedulerRange } from './scheduler.types';
import { schedulerYear } from './scheduler-year';

@Component({
  selector:'ngb-scheduler-year', standalone:true, changeDetection:ChangeDetectionStrategy.OnPush,
  template:`
    <p class="year-label" role="status">{{range().start.slice(0,4)}}</p>
    <div class="months">
      @for (month of calendar().months; track month.days[0].date) {
        <section [attr.aria-label]="month.label">
          <h3>{{month.label}}</h3>
          <div class="dates">
            @for (weekday of calendar().weekdays; track $index) { <small aria-hidden="true">{{weekday}}</small> }
            @for (day of month.days; track day.date; let first = $first) {
              @if (canOpen()) {
                <button type="button" [attr.data-date]="day.date" [attr.aria-label]="day.label" [title]="day.label"
                  [style.grid-column-start]="first ? month.offset+1 : null" [attr.tabindex]="tabDate(month.days[0].date) === day.date ? 0 : -1"
                  (focus)="focusDate.set(day.date)" (keydown)="moveFocus($event,day.date)" (click)="openDate.emit(day.date)">
                  {{day.number}} @if(day.count){<b>{{day.count}}</b>}
                </button>
              } @else {
                <span class="readonly" [style.grid-column-start]="first ? month.offset+1 : null">
                  <span aria-hidden="true">{{day.number}} @if(day.count){<b>{{day.count}}</b>}</span><span class="sr">{{day.label}}</span>
                </span>
              }
            }
          </div>
        </section>
      }
    </div>`,
  styles:[`
    :host {display:block}
    .year-label {font-size:1.25rem;font-weight:600;margin:.75rem}
    .months {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr));gap:1rem;padding:.75rem}
    section {border:1px solid var(--ngb-border-color,#dee2e6);border-radius:var(--ngb-radius-md,.375rem);padding:.5rem}
    h3 {font-size:1rem;margin:.25rem 0 .5rem}
    .dates {display:grid;grid-template-columns:repeat(7,minmax(0,1fr));text-align:center}
    small {padding-block:.25rem}
    button,.readonly {min-height:2.5rem;line-height:1.1;padding:.2rem 0;display:grid;align-content:start;justify-items:center}
    button {font:inherit;cursor:pointer;color:inherit;background:transparent;border:0;border-radius:var(--ngb-radius-sm,.25rem)}
    button:hover {background:var(--ngb-hover-bg,#f1f3f5)}
    button:focus-visible {outline:2px solid var(--ngb-primary,#0d6efd);outline-offset:-2px}
    b {display:block;width:fit-content;margin:auto;background:var(--ngb-primary,#0d6efd);color:var(--ngb-on-primary,#fff);border-radius:.5rem;padding:0 .25rem;font-size:.7rem}
    .sr {position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden;white-space:nowrap}
  `]
})
export class SchedulerYearComponent {
  readonly range = input.required<NgbSchedulerRange>();
  readonly date = input.required<string>();
  readonly events = input.required<readonly NgbSchedulerEvent[]>();
  readonly locale = input.required<string>();
  readonly weekStartsOn = input.required<number>();
  readonly canOpen = input.required<boolean>();
  readonly openDate = output<string>();
  protected readonly calendar = computed(()=>schedulerYear(this.range(),this.events(),this.weekStartsOn(),this.locale()));
  protected readonly focusDate = signal('');
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  protected tabDate(first: string): string {
    const month = first.slice(0,7);
    return [this.focusDate(),this.date()].find(date=>date.startsWith(month)) ?? first;
  }
  protected moveFocus(event: KeyboardEvent, date: string): void {
    const step = this.host.nativeElement.ownerDocument.defaultView?.getComputedStyle(this.host.nativeElement).direction === 'rtl' ? -1 : 1;
    const offsets: Record<string,number> = {ArrowLeft:-step,ArrowRight:step,ArrowUp:-7,ArrowDown:7};
    const offset = offsets[event.key];
    if (!offset || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const next = new Date(date+'T00:00:00Z');
    next.setUTCDate(next.getUTCDate()+offset);
    this.host.nativeElement.querySelector<HTMLButtonElement>('button[data-date="'+next.toISOString().slice(0,10)+'"]')?.focus();
  }
}
