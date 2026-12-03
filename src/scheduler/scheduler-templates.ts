import { Directive, inject, TemplateRef } from '@angular/core';
import { NgbSchedulerEditorContext, NgbSchedulerEvent, NgbSchedulerSlot, NgbSchedulerView } from './scheduler.types';

/** Title content inside a built-in event button. */
export interface NgbSchedulerEventTemplateContext {
  $implicit: NgbSchedulerEvent;
  view: NgbSchedulerView;
}

/** Content inside a selectable time-grid slot. */
export interface NgbSchedulerSlotTemplateContext {
  $implicit: NgbSchedulerSlot;
  selected: boolean;
}

/** A civil date and its localized date heading. */
export interface NgbSchedulerHeaderTemplateContext {
  $implicit: string;
  label: string;
}

/** Display label and assigned resource IDs for a resource lane. */
export interface NgbSchedulerResourceTemplateContext {
  $implicit: string;
  assignments: Readonly<Record<string, string | null>>;
}

/** An empty result in a built-in view. date is present for a single Agenda day. */
export interface NgbSchedulerEmptyTemplateContext {
  $implicit: NgbSchedulerView;
  date?: string;
  reason: 'events' | 'days' | 'resources';
}

@Directive({selector:'ng-template[ngbSchedulerEventTemplate]', exportAs:'ngbSchedulerEventTemplate', standalone:true})
export class NgbSchedulerEventTemplateDirective {
  readonly template: TemplateRef<NgbSchedulerEventTemplateContext> = inject(TemplateRef);
  static ngTemplateContextGuard(_directive: NgbSchedulerEventTemplateDirective, _context: unknown): _context is NgbSchedulerEventTemplateContext {
    return true;
  }
}

@Directive({selector:'ng-template[ngbSchedulerSlotTemplate]', exportAs:'ngbSchedulerSlotTemplate', standalone:true})
export class NgbSchedulerSlotTemplateDirective {
  readonly template: TemplateRef<NgbSchedulerSlotTemplateContext> = inject(TemplateRef);
  static ngTemplateContextGuard(_directive: NgbSchedulerSlotTemplateDirective, _context: unknown): _context is NgbSchedulerSlotTemplateContext {
    return true;
  }
}

@Directive({selector:'ng-template[ngbSchedulerHeaderTemplate]', exportAs:'ngbSchedulerHeaderTemplate', standalone:true})
export class NgbSchedulerHeaderTemplateDirective {
  readonly template: TemplateRef<NgbSchedulerHeaderTemplateContext> = inject(TemplateRef);
  static ngTemplateContextGuard(_directive: NgbSchedulerHeaderTemplateDirective, _context: unknown): _context is NgbSchedulerHeaderTemplateContext {
    return true;
  }
}

@Directive({selector:'ng-template[ngbSchedulerResourceTemplate]', exportAs:'ngbSchedulerResourceTemplate', standalone:true})
export class NgbSchedulerResourceTemplateDirective {
  readonly template: TemplateRef<NgbSchedulerResourceTemplateContext> = inject(TemplateRef);
  static ngTemplateContextGuard(_directive: NgbSchedulerResourceTemplateDirective, _context: unknown): _context is NgbSchedulerResourceTemplateContext {
    return true;
  }
}

@Directive({selector:'ng-template[ngbSchedulerEmptyTemplate]', exportAs:'ngbSchedulerEmptyTemplate', standalone:true})
export class NgbSchedulerEmptyTemplateDirective {
  readonly template: TemplateRef<NgbSchedulerEmptyTemplateContext> = inject(TemplateRef);
  static ngTemplateContextGuard(_directive: NgbSchedulerEmptyTemplateDirective, _context: unknown): _context is NgbSchedulerEmptyTemplateContext {
    return true;
  }
}

@Directive({selector:'ng-template[ngbSchedulerEditorTemplate]', exportAs:'ngbSchedulerEditorTemplate', standalone:true})
export class NgbSchedulerEditorTemplateDirective {
  readonly template: TemplateRef<NgbSchedulerEditorContext> = inject(TemplateRef);
  static ngTemplateContextGuard(_directive: NgbSchedulerEditorTemplateDirective, _context: unknown): _context is NgbSchedulerEditorContext {
    return true;
  }
}
