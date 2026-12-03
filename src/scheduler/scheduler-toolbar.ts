import { Directive, inject, input, computed, TemplateRef } from '@angular/core';
import type { NgbSchedulerComponent } from './scheduler.component';
import { NgbSchedulerView, NgbSchedulerViewConfig, NgbSchedulerViewOptions } from './scheduler.types';

/** A view declaration directly inside a Scheduler. */
@Directive({ selector: 'ng-template[ngbSchedulerView]', standalone: true })
export class NgbSchedulerViewDirective {
  readonly type = input.required<NgbSchedulerView>({ alias: 'ngbSchedulerView' });
  readonly label = input<string>();
  readonly options = input<NgbSchedulerViewOptions>();
  readonly config = computed<NgbSchedulerViewConfig>(() => ({
    type: this.type(), label: this.label(), options: this.options(),
  }));
}

/** Use the Scheduler's navigation methods and live display state in a toolbar. */
export interface NgbSchedulerToolbarContext {
  $implicit: Pick<NgbSchedulerComponent,
    'displayedDate' | 'displayedView' | 'configuredViews' | 'viewLabel' | 'ready' |
    'navigate' | 'today' | 'chooseDate' | 'chooseView' | 'newEvent'>;
}

@Directive({
  selector: 'ng-template[ngbSchedulerToolbar]', exportAs: 'ngbSchedulerToolbar', standalone: true,
})
export class NgbSchedulerToolbarDirective {
  readonly template: TemplateRef<NgbSchedulerToolbarContext> = inject(TemplateRef);
  static ngTemplateContextGuard(_directive: NgbSchedulerToolbarDirective, _context: unknown): _context is NgbSchedulerToolbarContext {
    return true;
  }
}
