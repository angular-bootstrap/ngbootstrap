import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NgbSchedulerComponent } from './scheduler.component';
import { NgbSchedulerToolbarDirective, NgbSchedulerViewDirective } from './scheduler-toolbar';

@Component({
  imports: [NgbSchedulerComponent, NgbSchedulerViewDirective, NgbSchedulerToolbarDirective],
  template: `
    <ng-template ngbSchedulerToolbar #tools="ngbSchedulerToolbar" let-calendar>
      <button (click)="calendar.navigate(1)">Next {{calendar.displayedView}}</button>
    </ng-template>
    <ngb-scheduler date="2026-12-03" view="day" [views]="['month']" [dataSource]="load"
      [toolbarTemplate]="custom() ? tools.template : undefined" (viewChange)="changes.push($event)">
      @if (day()) { <ng-template ngbSchedulerView="day" [label]="label()" /> }
      @if (agenda()) { <ng-template ngbSchedulerView="agenda" /> }
    </ngb-scheduler>`,
})
class ToolbarHost {
  readonly label = signal('Appointments');
  readonly day = signal(true);
  readonly agenda = signal(true);
  readonly custom = signal(true);
  readonly load = jest.fn(async () => []);
  readonly changes: string[] = [];
}

describe('Scheduler toolbar and view declarations', () => {
  it('uses the active range and responds to label, declaration and toolbar changes', async () => {
    const fixture = TestBed.createComponent(ToolbarHost);
    const host = fixture.componentInstance;
    const root: HTMLElement = fixture.nativeElement;
    const settle = async () => { fixture.detectChanges(); await fixture.whenStable(); fixture.detectChanges(); };
    await settle();
    expect(host.changes).toEqual([]);
    expect(host.load).toHaveBeenCalledTimes(1);
    root.querySelector<HTMLButtonElement>('.scheduler-toolbar button')!.click();
    await settle();
    expect(host.load.mock.calls).toHaveLength(2);
    expect(host.load).toHaveBeenLastCalledWith(expect.objectContaining({start:'2026-12-04',view:'day'}), expect.anything());
    host.custom.set(false);
    host.label.set('Settlement day');
    await settle();
    expect(root.querySelector('.scheduler-view-switcher')?.textContent).toContain('Settlement day');
    expect(host.load.mock.calls).toHaveLength(2);
    host.day.set(false);
    await settle();
    expect(host.changes).toEqual(['agenda']);
    host.agenda.set(false);
    await settle();
    expect(host.changes).toEqual(['agenda','month']);
    expect(host.load.mock.calls).toHaveLength(4);
  });
});
