import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NgbSchedulerComponent } from './scheduler.component';
import { NgbSchedulerCustomView, NgbSchedulerCustomViewDirective, schedulerCustomEvents, schedulerCustomRange } from './scheduler-custom-view';
import { NgbSchedulerDataSource, NgbSchedulerEvent, NgbSchedulerView } from './scheduler.types';

const event: NgbSchedulerEvent = {id:'a',title:'Clearance',allDay:true,start:'2027-01-01',end:'2027-01-02'};
const definition: NgbSchedulerCustomView = {
  range:date=>({start:date,end:date.slice(0,8)+'08'}),
  navigate:(_date,direction)=>direction===1?'2027-02-01':'2027-01-01',
};
@Component({standalone:true,imports:[NgbSchedulerComponent,NgbSchedulerCustomViewDirective],
  template:`<ng-template ngbSchedulerCustomView #board="ngbSchedulerCustomView" let-rows let-open="activate">
    @for(row of rows;track row.id){<button class="record" (click)="open(row)">{{row.title}}</button>}
  </ng-template>
  <ngb-scheduler date="2027-01-01" view="custom" [views]="views" [events]="events" [customView]="rules()"
    [customViewTemplate]="board.template" [dataSource]="source" (eventActivate)="activated.push($event)" />`})
class Host {
  views: NgbSchedulerView[] = ['custom','day'];
  readonly rules = signal<NgbSchedulerCustomView|undefined>(definition);
  events = [event];
  source?: NgbSchedulerDataSource;
  activated: NgbSchedulerEvent[] = [];
}

describe('Scheduler custom extension',()=>{
  it('clips exclusive ends and includes local-midnight overlaps in display time',()=>{
    const range = schedulerCustomRange(definition,'2027-01-01','America/Chicago');
    const crossing = {...event,id:'b',allDay:false,start:'2027-01-08T03:00:00Z',end:'2027-01-08T06:00:00Z'};
    expect(schedulerCustomEvents([event,crossing,{...event,id:'c',start:'2026-12-30',end:'2027-01-01'},
      {...crossing,id:'d',start:'2027-01-08T06:00:00Z',end:'2027-01-08T06:30:00Z'}],range)).toEqual([event,crossing]);
    expect(()=>schedulerCustomRange(definition,'2027-01-09','UTC')).toThrow('include');
    expect(()=>schedulerCustomRange({...definition,range:()=>({start:'bad',end:'2027-01-08'})},'2027-01-01','UTC')).toThrow();
  });
  it('activates the original record once and reports a missing definition',()=>{
    const f=TestBed.createComponent(Host);f.detectChanges();
    f.nativeElement.querySelector('.record').click();
    expect(f.componentInstance.activated).toEqual([event]);
    f.componentInstance.rules.set(undefined);f.detectChanges();
    expect(f.nativeElement.querySelector('[role=alert]').textContent).toContain('customView');
    f.componentInstance.rules.set(definition);f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Clearance');
  });
  it('cancels superseded custom loads and ignores a late completion',async()=>{
    const pending: {signal:AbortSignal; resolve:(events:readonly NgbSchedulerEvent[])=>void}[]=[];
    const f=TestBed.createComponent(Host);
    f.componentInstance.source=(_range,signal)=>new Promise(resolve=>pending.push({signal,resolve}));
    f.detectChanges();await Promise.resolve();
    const grid=f.debugElement.query(By.directive(NgbSchedulerComponent)).componentInstance as NgbSchedulerComponent;
    grid.navigate(1);await Promise.resolve();
    expect(pending).toHaveLength(2);expect(pending[0].signal.aborted).toBe(true);
    pending[1].resolve([{...event,start:'2027-02-02',end:'2027-02-03',title:'New period'}]);
    pending[0].resolve([event]);await f.whenStable();f.detectChanges();
    expect(f.nativeElement.querySelector('.record').textContent).toBe('New period');
  });
});
