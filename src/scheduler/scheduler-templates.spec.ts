import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NgbSchedulerComponent } from './scheduler.component';
import { NgbSchedulerEventTemplateDirective, NgbSchedulerSlotTemplateDirective } from './scheduler-templates';

@Component({
  standalone: true,
  imports: [NgbSchedulerComponent, NgbSchedulerEventTemplateDirective, NgbSchedulerSlotTemplateDirective],
  template: `
    <ng-template ngbSchedulerEventTemplate #title="ngbSchedulerEventTemplate" let-event let-view="view">
      <b>{{view}}/{{event.id}}</b>
    </ng-template>
    <ng-template ngbSchedulerSlotTemplate #cell="ngbSchedulerSlotTemplate" let-slot let-selected="selected">
      <small>{{selected ? 'Chosen' : slot.time}}</small>
    </ng-template>
    <ngb-scheduler date="2026-12-03" view="day" [startHour]="9" [endHour]="12"
      [dataSource]="load" [eventTemplate]="custom() ? title.template : undefined"
      [slotTemplate]="cell.template" />`,
})
class TemplateHost {
  readonly custom = signal(true);
  readonly load = jest.fn(async () => [
    {id:'review', title:'Desk review', start:'2026-12-03T09:00:00Z', end:'2026-12-03T10:00:00Z'},
  ]);
}

describe('Scheduler content templates', () => {
  it('preserves slot selection and the loaded range when event content changes', async () => {
    const fixture = TestBed.createComponent(TemplateHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('.scheduler-event b')?.textContent).toContain('day/review');
    const slot = element.querySelector<HTMLButtonElement>('.scheduler-slot')!;
    slot.click();
    fixture.detectChanges();
    expect(slot.textContent).toContain('Chosen');
    fixture.componentInstance.custom.set(false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(element.querySelector('.scheduler-event')?.textContent).toContain('Desk review');
    expect(slot.getAttribute('aria-pressed')).toBe('true');
    expect(fixture.componentInstance.load).toHaveBeenCalledTimes(1);
  });
});
