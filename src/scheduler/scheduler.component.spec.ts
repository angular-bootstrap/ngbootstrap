import { NgbSchedulerSeries, ngbSchedulerSplitSeries } from './scheduler-recurrence';
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { NgbSchedulerComponent } from './scheduler.component';
import { NgbSchedulerEvent } from './scheduler.types';

const event: NgbSchedulerEvent = { id: '1', title: 'Review', start: '2026-12-01T09:00:00Z', end: '2026-12-01T10:00:00Z' };
async function create() {
  await TestBed.configureTestingModule({ imports: [NgbSchedulerComponent] }).compileComponents();
  const fixture = TestBed.createComponent(NgbSchedulerComponent);
  fixture.componentRef.setInput('date', '2026-12-01');
  fixture.componentRef.setInput('events', [event]);
  fixture.detectChanges();
  return fixture;
}
describe('Scheduler', () => {
  it('navigates full years and requests only the drilled date from the datasource', async () => {
    const f = await create(), c = f.componentInstance;
    const source = jest.fn(async () => []);
    f.componentRef.setInput('views',['year','day']);
    f.componentRef.setInput('view','year');
    f.componentRef.setInput('dataSource',source);
    f.detectChanges(); await f.whenStable(); f.detectChanges();
    expect(c.range).toMatchObject({start:'2026-01-01',end:'2027-01-01'});
    c.navigate(1); await f.whenStable(); f.detectChanges();
    expect(c.range).toMatchObject({start:'2027-01-01',end:'2028-01-01'});
    source.mockClear();
    const change = jest.fn(); c.rangeChange.subscribe(change);
    f.nativeElement.querySelector('[data-date="2027-05-12"]').click();
    await f.whenStable(); f.detectChanges();
    expect(source).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenCalledTimes(1);
    expect(c.range).toMatchObject({view:'day',start:'2027-05-12',end:'2027-05-13'});
  });
  it('renders a single read-only Year when Day is absent, including weekends', async () => {
    const f = await create();
    f.componentRef.setInput('views',['year']);
    f.componentRef.setInput('hiddenDays',[0,6]);
    f.componentRef.setInput('resources',[{key:'team',label:'Team',items:[{id:'a',label:'A'}]}]);
    f.componentRef.setInput('grouping',{orientation:'vertical',resources:['team']});
    f.detectChanges();
    expect(f.nativeElement.querySelectorAll('ngb-scheduler-year')).toHaveLength(1);
    expect(f.nativeElement.querySelectorAll('ngb-scheduler-year .readonly')).toHaveLength(365);
    expect(f.nativeElement.querySelector('ngb-scheduler-year button')).toBeNull();
  });
  it('requests contiguous Multi-Week ranges once and honors per-view counts', async () => {
    const f = await create(), c = f.componentInstance;
    const source = jest.fn(async () => []);
    f.componentRef.setInput('date','2026-12-30');
    f.componentRef.setInput('view','multi-week');
    f.componentRef.setInput('views',[{type:'multi-week',options:{multiWeekCount:2,weekStartsOn:0}},'day']);
    f.componentRef.setInput('dataSource',source);
    f.detectChanges(); await f.whenStable(); f.detectChanges();
    expect(c.range).toMatchObject({start:'2026-12-27',end:'2027-01-10'});
    source.mockClear();
    f.componentRef.setInput('hiddenDays',[0,6]); f.detectChanges();
    expect(source).not.toHaveBeenCalled();
    expect(f.nativeElement.querySelectorAll('.scheduler-month-date')).toHaveLength(10);
    c.navigate(1); await Promise.resolve(); expect(source).toHaveBeenCalledTimes(1);
    expect(c.range).toMatchObject({start:'2027-01-10',end:'2027-01-24'});
    c.navigate(-1); expect(c.displayedDate).toBe('2026-12-30');
  });
  it('packs Month spans, exposes overflow and drills down with one range notification', async () => {
    const f = await create(), c = f.componentInstance;
    f.componentRef.setInput('view','month');
    f.componentRef.setInput('hiddenDays',[0,6]);
    f.componentRef.setInput('events', [
      {id:'span',title:'Close',allDay:true,start:'2026-11-30',end:'2026-12-09'},
      ...[1,2,3,4].map(id => ({...event,id:String(id)}))
    ]);
    f.detectChanges();
    expect(c.range).toMatchObject({start:'2026-11-30',end:'2027-01-04'});
    expect(f.nativeElement.querySelector('.scheduler-month-week').querySelectorAll('.scheduler-month-date')).toHaveLength(5);
    expect(f.nativeElement.querySelectorAll('[data-event-id="span"]')).toHaveLength(2);
    f.nativeElement.querySelector('.scheduler-month-more').click(); f.detectChanges();
    expect(c.overflowItems()).toHaveLength(2);
    const changed = jest.fn(); c.rangeChange.subscribe(changed);
    f.nativeElement.querySelector('.scheduler-month-date button').click(); f.detectChanges();
    expect(c.displayedView).toBe('day');
    expect(changed).toHaveBeenCalledTimes(1);
  });
  it('navigates Month across a year boundary and rejects time-axis overrides', async () => {
    const f = await create(), c = f.componentInstance;
    f.componentRef.setInput('views',['month']); f.detectChanges();
    expect(f.nativeElement.querySelector('.scheduler-month-date button')).toBeNull();
    c.navigate(1); expect(c.displayedDate).toBe('2027-01-01');
    c.navigate(-1); expect(c.displayedDate).toBe('2026-12-01');
    f.componentRef.setInput('views',[{type:'month',options:{scrollTime:'09:00'}}]); f.detectChanges();
    expect(c.error()).toContain('not supported');
  });
  it('rejects stale conversion and duplicate series IDs before persistence',async()=>{
    const f=await create(),c=f.componentInstance,handler=jest.fn(async r=>r.series);
    c.seriesCreationHandler=handler;
    const series={id:'s',start:'2026-12-01T09:00',end:'2026-12-01T10:00',timeZone:'UTC',event:{title:'Review'},rule:{frequency:'daily' as const,interval:1,count:3},gap:'reject' as const,fold:'reject' as const};
    await expect(c.persistSeriesCreation({kind:'convert',series,original:{...event,title:'Stale'}},new AbortController().signal)).rejects.toThrow('changed');
    c.series=[series];await expect(c.persistSeriesCreation({kind:'create',series},new AbortController().signal)).rejects.toThrow('already exists');expect(handler).not.toHaveBeenCalled();
    c.series=[];await c.persistSeriesCreation({kind:'convert',series,original:event},new AbortController().signal);expect(handler).toHaveBeenCalledTimes(1);expect(c.mutationPending()).toBe(false);f.destroy();
  });
  it('rejects stale and colliding split transactions before the handler',async()=>{
    const f=await create(),c=f.componentInstance;
    const series:NgbSchedulerSeries={id:'s',start:'2026-12-01T09:00',end:'2026-12-01T10:00',timeZone:'UTC',event:{title:'Review'},rule:{frequency:'daily',interval:1,count:3},gap:'skip',fold:'later'};
    const request=ngbSchedulerSplitSeries(series,'2026-12-02T09:00:00.000','next'),handler=jest.fn(async()=>undefined);c.seriesSplitHandler=handler;
    c.series=[{...series,event:{title:'Changed'}}];await expect(c.persistSeriesSplit(request,new AbortController().signal)).rejects.toThrow('changed');
    c.series=[series,{...series,id:'next'}];await expect(c.persistSeriesSplit(request,new AbortController().signal)).rejects.toThrow('already exists');expect(handler).not.toHaveBeenCalled();
    c.series=[series];await c.persistSeriesSplit(request,new AbortController().signal);expect(handler).toHaveBeenCalledTimes(1);expect(c.mutationPending()).toBe(false);f.destroy();
  });
  it('keeps event data immutable and emits one range per navigation', async () => {
    const f = await create(); const c = f.componentInstance;
    expect(f.nativeElement.querySelector('.scheduler-view-switcher [aria-pressed=true]').textContent).toBe('Week');
    const range = jest.fn(); const date = jest.fn(); c.rangeChange.subscribe(range); c.dateChange.subscribe(date);
    c.navigate(1); f.detectChanges();
    expect(date).toHaveBeenCalledWith('2026-12-08'); expect(range).toHaveBeenCalledTimes(1);
    f.componentRef.setInput('events', [{ ...event, title: 'Updated' }]); f.detectChanges();
    expect(c.displayedDate).toBe('2026-12-08'); expect(range).toHaveBeenCalledTimes(1);
    expect(event.title).toBe('Review');
  });
  it('activates events and selects civil slots through native buttons', async () => {
    const f = await create(); const c = f.componentInstance; const activate = jest.fn(); const select = jest.fn();
    c.eventActivate.subscribe(activate); c.slotSelect.subscribe(select);
    (f.nativeElement.querySelector('.scheduler-event') as HTMLButtonElement).click();
    expect(activate).toHaveBeenCalledWith(event);
    const button = f.nativeElement.querySelector('.scheduler-slots button') as HTMLButtonElement;
    button.click(); f.detectChanges();
    expect(select).toHaveBeenCalledWith({ date: '2026-11-30', time: '08:00', timeZone: 'UTC' });
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });
  it('renders proportional geometry and changes visible hours without a range request', async () => {
    const f = await create();
    const range = jest.fn(); f.componentInstance.rangeChange.subscribe(range);
    const button = f.nativeElement.querySelector('.scheduler-positioned-event') as HTMLButtonElement;
    expect(button.style.top).toBe('90px'); expect(button.style.height).toBe('90px');
    f.componentInstance.toggleHours(); f.detectChanges();
    expect(f.nativeElement.querySelector('.scheduler-positioned-event').style.top).toBe('810px');
    expect(range).not.toHaveBeenCalled();
    f.componentRef.setInput('showAllDay', false); f.detectChanges();
    expect(f.nativeElement.querySelector('.scheduler-all-day')).toBeNull();
  });
  it('navigates multi-day ranges and filters configured working days without duplicate range changes', async () => {
    const f = await create(); const c = f.componentInstance; const changed = jest.fn();
    c.rangeChange.subscribe(changed);
    f.componentRef.setInput('multiDayCount', 4); f.detectChanges();
    c.chooseView('multi-day'); f.detectChanges();
    expect(c.days()).toHaveLength(4); expect(c.range?.end).toBe('2026-12-05');
    c.navigate(1); expect(c.displayedDate).toBe('2026-12-05');
    c.chooseView('work-week'); f.detectChanges();
    expect(c.days().map(d=>d.date)).toEqual(['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04']);
    f.componentRef.setInput('workDays', [0,2,4]); f.detectChanges();
    expect(c.days().map(d=>d.date)).toEqual(['2026-12-01','2026-12-03','2026-12-06']);
    const calls = changed.mock.calls.length;
    c.chooseView('work-week'); expect(changed).toHaveBeenCalledTimes(calls);
    f.componentRef.setInput('workDays', [1,1]); f.detectChanges();
    expect(f.nativeElement.querySelector('[role=alert]').textContent).toContain('unique weekdays');
  });
  it('updates the clock without reloading data and cleans up disabled/destroyed timers', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-01T09:15:00Z'));
    let update: (() => void) | undefined;
    const interval = jest.spyOn(globalThis, 'setInterval').mockImplementation(((callback: () => void) => { update = callback; return 123; }) as typeof setInterval);
    const clear = jest.spyOn(globalThis, 'clearInterval');
    try {
      const f = await create(); const c = f.componentInstance; const range = jest.fn();
      c.rangeChange.subscribe(range); f.detectChanges();
      expect(c.currentTime()?.minutes).toBe(555);
      expect(f.nativeElement.querySelector('.scheduler-now').style.top).toBe('112.5px');
      now.mockReturnValue(Date.parse('2026-12-01T09:16:00Z')); update!(); f.detectChanges();
      expect(c.currentTime()?.minutes).toBe(556); expect(range).not.toHaveBeenCalled();
      f.componentRef.setInput('showCurrentTime', false); f.detectChanges();
      expect(f.nativeElement.querySelector('.scheduler-now')).toBeNull(); expect(clear).toHaveBeenCalledWith(123);
      f.componentRef.setInput('showCurrentTime', true); f.detectChanges();
      expect(interval).toHaveBeenCalledTimes(2); f.destroy(); expect(clear).toHaveBeenCalledTimes(2);
    } finally { now.mockRestore(); interval.mockRestore(); clear.mockRestore(); }
  });
  it('renders one all-day span with the original event identity', async () => {
    const f = await create(); const allDay = {id:'span', title:'Processing window',allDay:true,start:'2026-12-01',end:'2026-12-04'};
    f.componentRef.setInput('events',[allDay]); f.detectChanges();
    const buttons = f.nativeElement.querySelectorAll('.scheduler-all-day-span');
    expect(buttons.length).toBe(1); expect(buttons[0].style.gridColumn).toBe('2 / span 3');
    const activate = jest.fn(); f.componentInstance.eventActivate.subscribe(activate); buttons[0].click();
    expect(activate).toHaveBeenCalledWith(allDay);
    f.componentInstance.chooseView('agenda'); f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.scheduler-event').length).toBe(3);
    f.destroy();
  });
  it('extends keyboard ranges, emits an exclusive end and clears with Escape', async () => {
    const f = await create(); f.componentRef.setInput('selectionMode','range'); f.detectChanges();
    const emit = jest.fn(); f.componentInstance.slotRangeSelect.subscribe(emit);
    const first = f.nativeElement.querySelector('.scheduler-slot') as HTMLButtonElement;
    first.focus(); first.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',shiftKey:true,bubbles:true})); f.detectChanges();
    expect(emit).toHaveBeenLastCalledWith({start:{date:'2026-11-30',time:'08:00',timeZone:'UTC'},end:{date:'2026-11-30',time:'10:00',timeZone:'UTC'}});
    expect(f.nativeElement.querySelectorAll('.scheduler-slot[aria-pressed=true]').length).toBe(2);
    expect(document.activeElement?.getAttribute('aria-label')).toContain('09:00');
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); f.detectChanges();
    expect(emit).toHaveBeenLastCalledWith(null); expect(f.componentInstance.selectedRange()).toBeNull();
    f.destroy();
  });
  it('commits a pointer range once and restores the previous range on cancellation', async () => {
    const f = await create(); f.componentRef.setInput('selectionMode','range'); f.detectChanges();
    const c = f.componentInstance, emit = jest.fn(); c.slotRangeSelect.subscribe(emit);
    const target = f.nativeElement.querySelector('.scheduler-slot') as HTMLElement;
    target.setPointerCapture=jest.fn(); target.releasePointerCapture=jest.fn(); target.hasPointerCapture=()=>true;
    const down={pointerId:1,pointerType:'touch',button:0,isPrimary:true,shiftKey:false,currentTarget:target,preventDefault:jest.fn()} as unknown as PointerEvent;
    c.slotPointerDown(down,'2026-11-30','08:00'); expect(emit).not.toHaveBeenCalled();
    c.slotPointerUp({pointerId:1} as PointerEvent); expect(emit).toHaveBeenCalledTimes(1);
    c.slotClick({detail:1} as MouseEvent,'2026-11-30','08:00'); expect(emit).toHaveBeenCalledTimes(1);
    const previous=c.selectedRange(); c.slotPointerDown(down,'2026-11-30','12:00'); c.cancelDrag();
    expect(c.selectedRange()).toEqual(previous); expect(emit).toHaveBeenCalledTimes(1); f.destroy();
  });
  it('clears a range on hour changes without requesting remote data', async () => {
    const f = await create(); f.componentRef.setInput('selectionMode','range'); f.detectChanges();
    const c = f.componentInstance, emit = jest.fn(), rangeChange = jest.fn();
    c.slotRangeSelect.subscribe(emit); c.rangeChange.subscribe(rangeChange);
    c.selectSlot('2026-11-30','08:00'); c.toggleHours();
    expect(emit).toHaveBeenLastCalledWith(null);
    expect(c.selectedRange()).toBeNull(); expect(rangeChange).not.toHaveBeenCalled();
    f.destroy();
  });
  it('reuses remote events for axis changes and clips the final selected slot', async () => {
    const f = await create(); const source = jest.fn().mockResolvedValue([event]);
    f.componentRef.setInput('dataSource',source); f.detectChanges();
    await Promise.resolve(); await Promise.resolve(); f.detectChanges();
    expect(source).toHaveBeenCalledTimes(1);
    f.componentRef.setInput('startTime','08:15'); f.componentRef.setInput('endTime','09:05');
    f.componentRef.setInput('slotDuration',60); f.componentRef.setInput('slotDivisions',2);
    f.componentRef.setInput('selectionMode','range'); f.detectChanges();
    await Promise.resolve(); expect(source).toHaveBeenCalledTimes(1);
    expect(f.componentInstance.slots).toEqual(['08:15','08:45']);
    f.componentInstance.selectSlot('2026-11-30','08:45');
    expect(f.componentInstance.selectedRange()?.end.time).toBe('09:05');
    expect(f.nativeElement.querySelectorAll('.scheduler-slot')[1].style.height).toBe('30px');
    f.destroy();
  });
  it('switches configured views, inherits settings and falls back once with one remote load', async () => {
    const f=await create(); const c=f.componentInstance;
    const source=jest.fn().mockResolvedValue([event]);
    f.componentRef.setInput('dataSource',source); f.detectChanges(); await Promise.resolve(); await Promise.resolve();
    const changed=jest.fn(); c.viewChange.subscribe(changed);
    f.componentRef.setInput('views',[{type:'day',label:'Appointments',options:{showAllDay:false,startTime:'09:15'}},'week']); f.detectChanges();
    await Promise.resolve(); expect(source).toHaveBeenCalledTimes(1);
    c.chooseView('day'); f.detectChanges(); await Promise.resolve(); await Promise.resolve(); f.detectChanges();
    expect(source).toHaveBeenCalledTimes(2); expect(c.slots[0]).toBe('09:15');
    expect(f.nativeElement.querySelector('.scheduler-all-day')).toBeNull();
    f.componentRef.setInput('view','day'); f.detectChanges(); await Promise.resolve(); expect(source).toHaveBeenCalledTimes(2);
    c.chooseView('agenda'); expect(c.displayedView).toBe('day');
    f.componentRef.setInput('views',['week']); f.detectChanges(); await Promise.resolve(); await Promise.resolve(); f.detectChanges();
    expect(source).toHaveBeenCalledTimes(3); expect(changed.mock.calls).toEqual([['day'],['week']]);
    expect(c.slots[0]).toBe('08:00'); expect(f.nativeElement.querySelector('.scheduler-all-day')).toBeTruthy();
    f.destroy();
  });
  it('filters hidden days without changing the remote range and allows per-view restoration', async () => {
    const f=await create(), c=f.componentInstance;
    const range=jest.fn(); c.rangeChange.subscribe(range);
    f.componentRef.setInput('hiddenDays',[0,6]); f.detectChanges();
    expect(c.days()).toHaveLength(5); expect(range).not.toHaveBeenCalled();
    f.componentRef.setInput('views',[{type:'week',options:{hiddenDays:[]}},'day']); f.detectChanges();
    expect(c.days()).toHaveLength(7);
    c.chooseView('day'); f.detectChanges(); expect(c.days()).toHaveLength(1);
    f.componentRef.setInput('views',[{type:'multi-day',options:{multiDayCount:1,hiddenDays:[2]}}]); f.detectChanges();
    expect(c.days()).toHaveLength(0); expect(f.nativeElement.textContent).toContain('No visible days'); f.destroy();
  });
  it('applies scroll targets after rendering and preserves manual scroll on reload', async () => {
    const f=await create(); const c=f.componentInstance;
    f.componentRef.setInput('scrollTime','10:00'); f.detectChanges(); await f.whenStable();
    let viewport=f.nativeElement.querySelector('.scheduler-viewport') as HTMLElement;
    expect(viewport.scrollTop).toBe(180); viewport.scrollTop=240;
    const source=jest.fn().mockResolvedValue([event]);
    f.componentRef.setInput('dataSource',source); f.detectChanges();
    await Promise.resolve(); await Promise.resolve(); f.detectChanges(); await f.whenStable();
    viewport=f.nativeElement.querySelector('.scheduler-viewport'); expect(viewport.scrollTop).toBe(240);
    c.chooseView('day'); f.detectChanges(); await Promise.resolve(); await Promise.resolve(); f.detectChanges(); await f.whenStable();
    expect(f.nativeElement.querySelector('.scheduler-viewport').scrollTop).toBe(180); f.destroy();
  });
  it('highlights ongoing events independently of the marker and shades without blocking slots', async () => {
    const now=jest.spyOn(Date,'now').mockReturnValue(Date.parse('2026-12-01T09:30:00Z'));
    try {
      const f=await create(), c=f.componentInstance;
      f.componentRef.setInput('showCurrentTime',false); f.componentRef.setInput('highlightOngoingEvents',true);
      f.componentRef.setInput('showBusinessHours',true); f.detectChanges();
      expect(f.nativeElement.querySelector('.scheduler-now')).toBeNull();
      expect(f.nativeElement.querySelector('.scheduler-ongoing').textContent).toContain('In progress');
      expect(f.nativeElement.querySelectorAll('.scheduler-non-business').length).toBeGreaterThan(0);
      expect(f.nativeElement.querySelector('.scheduler-slot').disabled).toBe(false);
      c.chooseView('agenda'); f.detectChanges();
      expect(f.nativeElement.querySelector('.scheduler-ongoing').textContent).toContain('In progress');
      expect(f.nativeElement.querySelector('.scheduler-non-business')).toBeNull();
      f.componentRef.setInput('highlightOngoingEvents',false); f.detectChanges();
      expect(c.ongoingIds().size).toBe(0); f.destroy();
    } finally { now.mockRestore(); }
  });
  it('exposes bounded overflow, activates original records and restores focus', async () => {
    const f=await create(); const c=f.componentInstance;
    const short=Array.from({length:14},(_,i)=>({...event,id:`short-${i}`,title:`Short ${i}`,end:'2026-12-01T09:05:00Z'}));
    f.componentRef.setInput('view','day'); f.componentRef.setInput('events',short); f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.scheduler-positioned-event')).toHaveLength(0);
    const trigger=f.nativeElement.querySelector('.scheduler-overflow-controls button') as HTMLButtonElement;
    trigger.focus(); trigger.click(); f.detectChanges(); await f.whenStable();
    expect(f.nativeElement.querySelectorAll('.scheduler-overflow-panel .scheduler-event')).toHaveLength(10);
    const activated=jest.fn();c.eventActivate.subscribe(activated);
    f.nativeElement.querySelector('.scheduler-overflow-panel .scheduler-event').click();expect(activated).toHaveBeenCalledWith(short[0]);
    c.changeOverflowPage(1); f.detectChanges(); await f.whenStable();
    expect(f.nativeElement.querySelectorAll('.scheduler-overflow-panel .scheduler-event')).toHaveLength(4);
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));f.detectChanges();
    expect(document.activeElement).toBe(trigger);expect(c.overflowDate()).toBeNull(); f.destroy();
  });
  it('moves slot focus to events with F2 and restores it with Escape', async () => {
    const f=await create();const slot=f.nativeElement.querySelectorAll('.scheduler-time-column')[1].querySelector('.scheduler-slot') as HTMLButtonElement;
    slot.focus(); slot.dispatchEvent(new KeyboardEvent('keydown',{key:'F2',bubbles:true}));
    expect(document.activeElement?.classList.contains('scheduler-positioned-event')).toBe(true);
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    expect(document.activeElement?.classList.contains('scheduler-slot')).toBe(true);f.destroy();
  });
  it('keeps one time-grid tab stop and moves across days including empty days', async () => {
    const f=await create(); f.detectChanges();
    const root=f.nativeElement as HTMLElement;
    const entry=()=>root.querySelectorAll('.scheduler-slot[tabindex="0"],.scheduler-positioned-event[tabindex="0"]');
    expect(entry()).toHaveLength(1);
    const card=root.querySelector('.scheduler-positioned-event') as HTMLButtonElement;card.focus(); f.detectChanges();
    expect(entry()).toHaveLength(1);expect(entry()[0]).toBe(card);
    card.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));f.detectChanges();
    expect(document.activeElement?.getAttribute('aria-label')).toContain('Wed, Dec 2');
    expect(document.activeElement?.classList.contains('scheduler-slot')).toBe(true);
    expect(entry()).toHaveLength(1);f.destroy();
  });
  it('starts bounded auto-scroll during drag and clears it on cancellation', async () => {
    const f=await create(); f.componentRef.setInput('selectionMode','range');f.detectChanges();
    const c=f.componentInstance, target=f.nativeElement.querySelector('.scheduler-slot') as HTMLElement;
    target.setPointerCapture=jest.fn();target.hasPointerCapture=()=>false;
    const oldPoint=document.elementFromPoint; document.elementFromPoint=jest.fn().mockReturnValue(target);
    const timer=jest.spyOn(globalThis,'setInterval'),clear=jest.spyOn(globalThis,'clearInterval');
    c.slotPointerDown({pointerId:1,button:0,isPrimary:true,currentTarget:target,preventDefault:jest.fn()} as unknown as PointerEvent,'2026-11-30','08:00');
    c.slotPointerMove({pointerId:1,clientX:1,clientY:1} as PointerEvent);
    expect(timer).toHaveBeenLastCalledWith(expect.any(Function),40);
    c.cancelDrag();expect(clear).toHaveBeenCalled();
    document.elementFromPoint=oldPoint;timer.mockRestore();clear.mockRestore();f.destroy();
  });
  it('keeps RTL edge-drag selection outside the right-hand time gutter', async () => {
    const f=await create(); f.componentRef.setInput('selectionMode','range'); f.detectChanges();
    const root=f.nativeElement as HTMLElement, c=f.componentInstance;
    const viewport=root.querySelector('.scheduler-viewport') as HTMLElement;
    viewport.style.direction='rtl';
    const rect=(left:number,right:number)=>({left,right,top:0,bottom:600,width:right-left,height:600,x:left,y:0,toJSON:()=>({})});
    viewport.getBoundingClientRect=()=>rect(0,400);
    (root.querySelector('.scheduler-axis') as HTMLElement).getBoundingClientRect=()=>rect(320,400);
    const columns=root.querySelectorAll<HTMLElement>('.scheduler-time-column');
    columns.forEach((column,index)=>column.getBoundingClientRect=()=>rect(index === 0 ? 0 : 70,index === 0 ? 70 : 320));
    const target=columns[0].querySelector('.scheduler-slot') as HTMLElement;
    target.setPointerCapture=jest.fn(); target.hasPointerCapture=()=>false;
    const timer=jest.spyOn(globalThis,'setInterval');
    c.slotPointerDown({pointerId:1,button:0,isPrimary:true,currentTarget:target,preventDefault:jest.fn()} as unknown as PointerEvent,'2026-11-30','08:00');
    c.slotPointerMove({pointerId:1,clientX:5,clientY:100} as PointerEvent);
    const tick=timer.mock.calls[timer.mock.calls.length-1][0] as ()=>void; tick();
    expect(c.selectedRange()?.end.date).toBe('2026-11-30');
    c.cancelDrag(); timer.mockRestore(); f.destroy();
  });
  it('groups without duplicating activation and includes resource context in slots', async () => {
    const f=await create();
    f.componentRef.setInput('resources',[{key:'staff',label:'Staff',items:[{id:'a',label:'A'},{id:'b',label:'B'}]}]);
    f.componentRef.setInput('events',[{...event,resources:{staff:['a','b']}}]);
    f.componentRef.setInput('grouping',{resources:['staff'],orientation:'horizontal'});f.detectChanges();
    expect(f.nativeElement.querySelectorAll('.scheduler-toolbar')).toHaveLength(1);
    expect(f.nativeElement.querySelectorAll('.scheduler-resource-lane')).toHaveLength(2);
    const activate=jest.fn(),slot=jest.fn();f.componentInstance.eventActivate.subscribe(activate);f.componentInstance.slotSelect.subscribe(slot);
    f.nativeElement.querySelector('.scheduler-positioned-event').click();expect(activate).toHaveBeenCalledTimes(1);expect(activate.mock.calls[0][0].id).toBe(event.id);
    f.nativeElement.querySelector('.scheduler-slot').click();expect(slot.mock.calls[0][0].resources).toEqual({staff:'a'});
    f.destroy();
  });
  it('reuses a remote range when resource presentation changes', async () => {
    const f=await create(); const source=jest.fn().mockResolvedValue([{...event,resources:{staff:['a']}}]);
    f.componentRef.setInput('dataSource',source);f.detectChanges();
    await Promise.resolve();await Promise.resolve();await Promise.resolve();f.detectChanges();
    expect(source).toHaveBeenCalledTimes(1);
    f.componentRef.setInput('resources',[{key:'staff',label:'Staff',items:[{id:'a',label:'A'}]}]);
    f.componentRef.setInput('grouping',{resources:['staff'],orientation:'vertical'});f.detectChanges();
    await Promise.resolve();expect(source).toHaveBeenCalledTimes(1);
    expect(f.nativeElement.querySelectorAll('.scheduler-positioned-event')).toHaveLength(1);
    f.destroy();
  });
  it('opens opt-in preview once with safe details and restores focus on dismissal', async () => {
    const f=await create();const root=f.nativeElement as HTMLElement;
    const card=root.querySelector('.scheduler-event') as HTMLButtonElement;
    card.click();expect(f.componentInstance.previewEvent()).toBeNull();
    const detailed={...event,description:'<script>unsafe()</script>',resources:{staff:['a']}};
    f.componentRef.setInput('events',[detailed]);f.componentRef.setInput('showEventPreview',true);
    f.componentRef.setInput('resources',[{key:'staff',label:'Advisor',items:[{id:'a',label:'Maya'}]}]);f.detectChanges();
    const dialog=root.querySelector('dialog') as HTMLDialogElement;
    dialog.showModal=jest.fn(()=>dialog.setAttribute('open',''));dialog.close=jest.fn(()=>dialog.removeAttribute('open'));
    const activate=jest.fn();f.componentInstance.eventActivate.subscribe(activate);
    const button=root.querySelector('.scheduler-event') as HTMLButtonElement;button.focus();button.click();f.detectChanges();
    expect(activate).toHaveBeenCalledTimes(1);expect(f.componentInstance.previewEvent()).toBe(detailed);
    expect(dialog.textContent).toContain('<script>unsafe()</script>');expect(dialog.querySelector('script')).toBeNull();
    expect(dialog.textContent).toContain('Advisor: Maya');expect(dialog.textContent).toContain('2026');
    f.componentInstance.closeEventPreview();f.detectChanges();expect(f.componentInstance.previewEvent()).toBeNull();expect(document.activeElement).toBe(button);
    f.destroy();
  });
  it('dismisses stale previews when events are replaced and ignores unknown IDs', async () => {
    const f=await create();f.componentInstance.openEventPreview({...event,id:'unknown'});expect(f.componentInstance.previewEvent()).toBeNull();
    f.componentInstance.openEventPreview(event);expect(f.componentInstance.previewEvent()).toBe(event);
    f.componentRef.setInput('events',[]);f.detectChanges();expect(f.componentInstance.previewEvent()).toBeNull();f.destroy();
  });
  it('rejects stale originals before calling the persistence handler', async () => {
    const f=await create();const handler=jest.fn(async request=>request.event);f.componentRef.setInput('mutationHandler',handler);f.detectChanges();
    const original={...event};f.componentRef.setInput('events',[{...event,title:'Changed remotely'}]);f.detectChanges();
    await expect(f.componentInstance.persistEdit({kind:'update',event:{...event,title:'Draft'},original},new AbortController().signal)).rejects.toThrow('changed');
    expect(handler).not.toHaveBeenCalled();f.destroy();
  });
  it.each([false,true])('moves across columns and cancels outside releases (RTL: %s)', async rtl => {
    const f=await create(),c=f.componentInstance;f.componentRef.setInput('eventTransformEnabled',true);f.componentRef.setInput('mutationHandler',async request=>request.event);f.detectChanges();
    const viewport=f.nativeElement.querySelector('.scheduler-viewport') as HTMLElement;
    const columns=Array.from(f.nativeElement.querySelectorAll('.scheduler-time-column')) as HTMLElement[];
    const box=(left:number,top:number,width:number,height:number)=>({left,top,right:left+width,bottom:top+height,width,height,x:left,y:top,toJSON:()=>({})});
    viewport.getBoundingClientRect=()=>box(0,0,800,500);
    columns.forEach((column,index)=>{column.getBoundingClientRect=()=>box((rtl?7-index:index)*100,100-viewport.scrollTop,100,600);});
    const target=columns[1].querySelector('.scheduler-positioned-event') as HTMLElement;
    target.setPointerCapture=jest.fn();target.hasPointerCapture=()=>true;target.releasePointerCapture=jest.fn();
    c.eventPointerDown({pointerId:1,button:0,isPrimary:true,currentTarget:target,target,pointerType:'touch',clientX:rtl?650:150,clientY:180} as unknown as PointerEvent,event);
    c.eventPointerMove({pointerId:1,clientX:rtl?550:250,clientY:180,preventDefault:jest.fn()} as unknown as PointerEvent);
    expect(c.transformDraft()!.event.start).toBe('2026-12-02T09:00:00.000Z');
    viewport.scrollTop=60;
    c.eventPointerMove({pointerId:1,clientX:rtl?550:250,clientY:180,preventDefault:jest.fn()} as unknown as PointerEvent);
    expect(c.transformDraft()!.event.start).toBe('2026-12-02T10:00:00.000Z');
    c.eventPointerUp({pointerId:1,clientX:900,clientY:180} as PointerEvent);
    expect(c.transformDraft()).toBeNull();expect(target.releasePointerCapture).toHaveBeenCalled();f.destroy();
  });
  it('steps through visible days rather than hidden-day gaps', async () => {
    const f=await create(),c=f.componentInstance;f.componentRef.setInput('eventTransformEnabled',true);f.componentRef.setInput('mutationHandler',async request=>request.event);f.componentRef.setInput('hiddenDays',[3]);f.detectChanges();
    c.startTransform(event);c.shiftTransformDay(1);expect(c.transformDraft()!.event.start).toBe('2026-12-03T09:00:00.000Z');c.cancelTransform();f.destroy();
  });
  it.each([true,false])('restores focus when a saved event leaves the view (toolbar: %s)', async toolbar => {
    const f=await create(),c=f.componentInstance;
    f.componentRef.setInput('view','day');f.componentRef.setInput('showToolbar',toolbar);
    f.componentRef.setInput('eventTransformEnabled',true);f.componentRef.setInput('mutationHandler',async request=>request.event);f.detectChanges();
    const opener=f.nativeElement.querySelector('.scheduler-positioned-event') as HTMLElement;opener.focus();
    c.mutationComplete.subscribe(result=>f.componentRef.setInput('events',[result.event]));
    c.startTransform(event);f.detectChanges();c.adjustTransform(1440);await c.applyTransform();f.detectChanges();await f.whenStable();f.detectChanges();
    expect(f.nativeElement.querySelector('.scheduler-positioned-event')).toBeNull();
    expect(document.activeElement).toBe(f.nativeElement.querySelector(toolbar?'.scheduler-toolbar button':'.scheduler-viewport'));f.destroy();
  });
  it.each(['pointercancel','lostpointercapture'])('discards a pointer resize on %s without persistence', async cancellation => {
    const f=await create(),c=f.componentInstance;const handler=jest.fn(async request=>request.event);
    f.componentRef.setInput('eventTransformEnabled',true);f.componentRef.setInput('mutationHandler',handler);f.detectChanges();
    const button=f.nativeElement.querySelector('.scheduler-positioned-event') as HTMLElement;
    const column=button.closest('.scheduler-time-column') as HTMLElement,viewport=f.nativeElement.querySelector('.scheduler-viewport') as HTMLElement;
    const rect={left:0,right:100,top:0,bottom:600,width:100,height:600,x:0,y:0,toJSON:()=>({})};
    viewport.getBoundingClientRect=()=>rect;column.getBoundingClientRect=()=>rect;
    button.setPointerCapture=jest.fn();button.hasPointerCapture=()=>true;button.releasePointerCapture=jest.fn();
    c.eventPointerDown({pointerId:7,button:0,isPrimary:true,currentTarget:button,target:button.querySelector('.scheduler-resize-end'),clientX:50,clientY:180} as unknown as PointerEvent,event);
    c.eventPointerMove({pointerId:7,clientX:50,clientY:225,preventDefault:jest.fn()} as unknown as PointerEvent);
    expect(c.transformDraft()!.event.start).toBe('2026-12-01T09:00:00.000Z');expect(c.transformDraft()!.event.end).not.toBe(event.end);
    button.dispatchEvent(new Event(cancellation));expect(c.transformDraft()).toBeNull();expect(handler).not.toHaveBeenCalled();expect(button.releasePointerCapture).toHaveBeenCalled();f.destroy();
  });
  it('routes an all-day cross-lane gesture to one parent draft and one save', async () => {
    const f=await create(),c=f.componentInstance,handler=jest.fn(async request=>request.event);
    const original={...event,allDay:true,start:'2026-12-01',end:'2026-12-03',resources:{staff:['a'],room:['one']}};
    f.componentRef.setInput('view','day');f.componentRef.setInput('events',[original]);f.componentRef.setInput('resources',[{key:'staff',label:'Advisor',items:[{id:'a',label:'Maya'},{id:'b',label:'Leo'}]}]);f.componentRef.setInput('grouping',{resources:['staff'],orientation:'horizontal'});f.componentRef.setInput('mutationHandler',handler);f.componentRef.setInput('eventTransformEnabled',true);f.detectChanges();
    const children=f.debugElement.queryAll(By.directive(NgbSchedulerComponent)).map(el=>el.componentInstance as NgbSchedulerComponent);
    const lanes=Array.from(f.nativeElement.querySelectorAll('.scheduler-resource-lane')) as HTMLElement[];
    const rect=(left:number,top:number,width:number,height:number)=>({left,top,right:left+width,bottom:top+height,width,height,x:left,y:top,toJSON:()=>({})});
    (f.nativeElement.querySelector('.scheduler-resource-lanes') as HTMLElement).getBoundingClientRect=()=>rect(0,0,750,600);
    lanes.forEach((lane,index)=>{
      (lane.querySelector('.scheduler-viewport') as HTMLElement).getBoundingClientRect=()=>rect(index*400,0,350,600);
      (lane.querySelector('.scheduler-all-day') as HTMLElement).getBoundingClientRect=()=>rect(index*400+80,50,270,80);
      (lane.querySelector('.scheduler-time-column') as HTMLElement).getBoundingClientRect=()=>rect(index*400+80,130,270,600);
    });
    const target=lanes[0].querySelector('.scheduler-all-day-span') as HTMLElement;target.setPointerCapture=jest.fn();target.hasPointerCapture=()=>true;target.releasePointerCapture=jest.fn();
    children[0].eventPointerDown({pointerId:9,button:0,isPrimary:true,currentTarget:target,target,clientX:150,clientY:80} as unknown as PointerEvent,original);
    children[0].eventPointerMove({pointerId:9,clientX:550,clientY:80,preventDefault:jest.fn()} as unknown as PointerEvent);
    children[0].eventPointerUp({pointerId:9,clientX:550,clientY:80} as PointerEvent);
    expect(children[0].transformDraft()).toBeNull();expect(c.transformDraft()!.event.resources).toEqual({staff:['b'],room:['one']});expect(handler).not.toHaveBeenCalled();
    await c.applyTransform();expect(handler).toHaveBeenCalledTimes(1);expect(original.resources.staff).toEqual(['a']);f.destroy();
  });
  it('commits a grouped all-day resource-only change once and preserves other assignments', async () => {
    const f=await create(),c=f.componentInstance,handler=jest.fn(async request=>request.event),done=jest.fn();
    const original={...event,allDay:true,start:'2026-12-01',end:'2026-12-03',resources:{staff:['a'],room:['one']}};
    f.componentRef.setInput('events',[original]);f.componentRef.setInput('resources',[{key:'staff',label:'Advisor',items:[{id:'a',label:'Maya'},{id:'b',label:'Leo'}]}]);
    f.componentRef.setInput('grouping',{resources:['staff'],orientation:'horizontal'});f.componentRef.setInput('mutationHandler',handler);f.componentRef.setInput('eventTransformEnabled',true);f.detectChanges();
    c.mutationComplete.subscribe(done);c.startTransform(original);expect(c.transformStep).toBe(1440);expect(c.canDragTransform).toBe(true);
    c.setTransformResource('staff','missing',true);expect(c.editError()).toContain('current resource list');expect(handler).not.toHaveBeenCalled();
    c.setTransformResource('staff','b',true);c.setTransformResource('staff','a',false);await c.applyTransform();
    expect(handler).toHaveBeenCalledTimes(1);expect(done).toHaveBeenCalledTimes(1);expect(handler.mock.calls[0][0].event.resources).toEqual({staff:['b'],room:['one']});expect(original.resources.staff).toEqual(['a']);f.destroy();
  });
  it('discards reassignment and treats reordered equivalent assignments as unchanged', async () => {
    const f=await create(),c=f.componentInstance,handler=jest.fn(async request=>request.event);
    const original={...event,resources:{staff:['a','b']}};
    f.componentRef.setInput('events',[original]);f.componentRef.setInput('resources',[{key:'staff',label:'Advisor',items:[{id:'a',label:'Maya'},{id:'b',label:'Leo'}]}]);f.componentRef.setInput('mutationHandler',handler);f.componentRef.setInput('eventTransformEnabled',true);f.detectChanges();
    c.startTransform(original);c.setTransformResource('staff','a',false);c.cancelTransform();expect(original.resources.staff).toEqual(['a','b']);
    c.startTransform(original);c.setTransformResource('staff','a',false);c.setTransformResource('staff','a',true);await c.applyTransform();expect(handler).not.toHaveBeenCalled();f.destroy();
  });
  it('saves a start-edge draft through the shared mutation pipeline', async () => {
    const f=await create(),c=f.componentInstance;const handler=jest.fn(async request=>request.event);
    f.componentRef.setInput('eventTransformEnabled',true);f.componentRef.setInput('mutationHandler',handler);f.detectChanges();
    c.startTransform(event);c.adjustTransform(30,'start');expect(c.transformDraft()!.event.end).toBe('2026-12-01T10:00:00.000Z');
    c.adjustTransform(30,'start');expect(c.editError()).toContain('after');expect(c.transformDraft()!.event.start).toBe('2026-12-01T09:30:00.000Z');
    await c.applyTransform();expect(handler).toHaveBeenCalledTimes(1);expect(handler.mock.calls[0][0].event.start).toContain('09:30');f.destroy();
  });
  it('retains a valid resize after invalid shortening and cancels without saving', async () => {
    const f=await create(),c=f.componentInstance;const handler=jest.fn(async request=>request.event);
    f.componentRef.setInput('eventTransformEnabled',true);f.componentRef.setInput('mutationHandler',handler);f.detectChanges();
    c.startTransform(event);c.adjustTransform(30,true);
    expect(c.transformDraft()!.event.start).toBe('2026-12-01T09:00:00.000Z');expect(c.transformDraft()!.event.end).toBe('2026-12-01T10:30:00.000Z');
    c.adjustTransform(-90,true);expect(c.editError()).toContain('after');expect(c.transformDraft()!.event.end).toContain('10:30');
    c.transformKeydown({key:'Escape',preventDefault:jest.fn(),stopPropagation:jest.fn()} as unknown as KeyboardEvent);
    expect(c.transformDraft()).toBeNull();expect(handler).not.toHaveBeenCalled();f.destroy();
  });
  it('keeps a submitted resize pending and ignores completion after destruction', async () => {
    const f=await create(),c=f.componentInstance;let resolve!:(event:NgbSchedulerEvent)=>void;let signal!:AbortSignal;
    f.componentRef.setInput('eventTransformEnabled',true);f.componentRef.setInput('mutationHandler',(_request:unknown,abort:AbortSignal)=>{signal=abort;return new Promise<NgbSchedulerEvent>(r=>resolve=r);});f.detectChanges();
    const complete=jest.fn();c.mutationComplete.subscribe(complete);c.startTransform(event);c.adjustTransform(30,true);const save=c.applyTransform();
    c.cancelTransform();expect(c.transformDraft()).not.toBeNull();expect(c.mutationPending()).toBe(true);
    f.destroy();expect(signal.aborted).toBe(true);resolve({...event,end:'2026-12-01T10:30:00Z'});await save;expect(complete).not.toHaveBeenCalled();
  });
  it('renders a non-interactive proposed position and avoids saving a net-zero move', async () => {
    const f=await create(),c=f.componentInstance;const handler=jest.fn(async request=>request.event);
    f.componentRef.setInput('eventTransformEnabled',true);f.componentRef.setInput('mutationHandler',handler);f.detectChanges();
    c.startTransform(event);c.adjustTransform(30);f.detectChanges();
    const preview=f.nativeElement.querySelector('.scheduler-transform-preview') as HTMLElement;
    expect(preview.getAttribute('aria-hidden')).toBe('true');expect(preview.textContent).toContain('Proposed');expect(preview.style.height).toBe('90px');
    expect(f.nativeElement.querySelector('.scheduler-transform-original')).toBeTruthy();
    c.adjustTransform(-30);await c.applyTransform();expect(handler).not.toHaveBeenCalled();expect(c.transformDraft()).toBeNull();f.destroy();
  });
  it('keeps movement drafts local, applies policy and emits one committed update', async () => {
    const f=await create();const handler=jest.fn(async request=>request.event);const done=jest.fn();
    f.componentRef.setInput('mutationHandler',handler);f.componentRef.setInput('eventTransformEnabled',true);f.detectChanges();
    f.componentInstance.mutationComplete.subscribe(done);
    f.componentInstance.startTransform(event);f.componentInstance.adjustTransform(30);
    expect(handler).not.toHaveBeenCalled();f.componentInstance.cancelTransform();expect(f.componentInstance.transformDraft()).toBeNull();
    f.componentInstance.startTransform(event);f.componentInstance.adjustTransform(30,true);
    f.componentRef.setInput('editPolicy',()=> 'Unavailable');
    await f.componentInstance.applyTransform();expect(handler).not.toHaveBeenCalled();expect(f.componentInstance.transformDraft()).not.toBeNull();
    f.componentRef.setInput('editPolicy',undefined);
    await f.componentInstance.applyTransform();expect(handler).toHaveBeenCalledTimes(1);expect(done).toHaveBeenCalledTimes(1);expect(f.componentInstance.transformDraft()).toBeNull();f.destroy();
  });
  it.each([false,true])('retains rejected/failed drafts and announces grouped save (all-day: %s)', async allDay => {
    const f=await create(),c=f.componentInstance;let protectedEdit=true;
    const original={...event,...(allDay?{allDay:true,start:'2026-12-01',end:'2026-12-03'}:{}),resources:{staff:['a']}};
    const handler=jest.fn().mockRejectedValueOnce(new Error('Try again')).mockImplementation(async request=>request.event),done=jest.fn();
    f.componentRef.setInput('editPolicy',()=>protectedEdit?'Protected':null);f.componentRef.setInput('events',[original]);f.componentRef.setInput('resources',[{key:'staff',label:'Staff',items:[{id:'a',label:'Advisor'}]}]);
    f.componentRef.setInput('grouping',{resources:['staff'],orientation:'horizontal'});f.componentRef.setInput('mutationHandler',handler);f.componentRef.setInput('eventTransformEnabled',true);f.detectChanges();
    await f.whenStable();f.detectChanges();
    c.mutationComplete.subscribe(done);c.startTransform(original);c.adjustTransform(allDay?1440:30,true);
    await c.applyTransform();
    expect(handler).not.toHaveBeenCalled();expect(c.editError()).toBe('Protected');expect(c.transformDraft()).not.toBeNull();
    protectedEdit=false;await c.applyTransform();
    expect(c.editError()).toBe('Try again');expect(c.transformDraft()).not.toBeNull();expect(done).not.toHaveBeenCalled();
    await c.applyTransform();f.componentRef.setInput('events',[{...original,end:allDay?'2026-12-04':'2026-12-01T10:30:00Z'}]);f.detectChanges();expect(handler).toHaveBeenCalledTimes(2);expect(done).toHaveBeenCalledTimes(1);
    expect(c.transformDraft()).toBeNull();expect(f.nativeElement.textContent).toContain('Appointment updated.');expect(original.end).toBe(allDay?'2026-12-03':event.end);
    c.startTransform(original);c.adjustTransform(allDay?1440:30);c.cancelTransform();f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Change cancelled.');expect(handler).toHaveBeenCalledTimes(2);f.destroy();
  });
  it('restores focus by stable ID after an edited event moves to another agenda day',async()=>{
    const f=await create(),c=f.componentInstance;
    f.componentRef.setInput('view','agenda');f.detectChanges();await f.whenStable();
    const moved={...event,start:'2026-12-02T09:00:00Z',end:'2026-12-02T10:00:00Z'};
    c.mutationComplete.subscribe(()=>f.componentRef.setInput('events',[moved]));
    c.finishEdit({kind:'update',event:moved,original:event});f.detectChanges();await f.whenStable();f.detectChanges();
    expect(document.activeElement?.getAttribute('data-event-id')).toBe(event.id);f.destroy();
  });
  it('rejects stale series before persistence and separates series policy from event writes',async()=>{
    const f=await create(),c=f.componentInstance;
    const series={id:'s',start:'2026-12-01',end:'2026-12-02',timeZone:'UTC',event:{title:'Review',allDay:true},rule:{frequency:'daily' as const,interval:1,count:3},gap:'skip' as const,fold:'later' as const};
    const handler=jest.fn(async request=>request.series),occurrence=jest.fn();f.componentRef.setInput('series',[series]);f.componentRef.setInput('seriesMutationHandler',handler);f.componentRef.setInput('mutationHandler',occurrence);f.detectChanges();
    const request={kind:'update' as const,series,original:series,occurrence:{seriesId:'s',originalStart:'2026-12-01'}};
    f.componentRef.setInput('series',[{...series,event:{...series.event,title:'Changed'}}]);await expect(c.persistSeries(request,new AbortController().signal)).rejects.toThrow('series changed');expect(handler).not.toHaveBeenCalled();
    f.componentRef.setInput('series',[series]);f.componentRef.setInput('seriesEditPolicy',()=> 'Protected');await expect(c.persistSeries(request,new AbortController().signal)).rejects.toThrow('Protected');expect(handler).not.toHaveBeenCalled();
    f.componentRef.setInput('seriesEditPolicy',undefined);await c.persistSeries(request,new AbortController().signal);expect(handler).toHaveBeenCalledTimes(1);expect(occurrence).not.toHaveBeenCalled();f.destroy();
  });
  it('enables movement in the display timezone', async () => {
    const f=await create();f.componentRef.setInput('mutationHandler',async request=>request.event);f.componentRef.setInput('eventTransformEnabled',true);f.componentRef.setInput('timeZone','America/Chicago');f.detectChanges();
    f.componentInstance.startTransform(event);expect(f.componentInstance.transformDraft()?.event.id).toBe(event.id);
    f.destroy();
  });
  it('rejects a saved create ID collision without emitting completion', async () => {
    const f=await create();const done=jest.fn();
    f.componentRef.setInput('mutationHandler',async()=>({...event}));f.detectChanges();
    f.componentInstance.mutationComplete.subscribe(done);
    expect(await f.componentInstance.submitMutation({kind:'create',event:{...event,id:'new'}})).toBeNull();
    expect(f.componentInstance.editError()).toContain('already exists');
    expect(done).not.toHaveBeenCalled();expect(f.componentInstance.mutationPending()).toBe(false);f.destroy();
  });
  it('shares external validation, deletion confirmation and completion', async () => {
    const f=await create();const handler=jest.fn(async request=>request.kind==='delete'?undefined:request.event);
    f.componentRef.setInput('mutationHandler',handler);f.componentRef.setInput('editMode','external');f.detectChanges();
    const done=jest.fn();f.componentInstance.mutationComplete.subscribe(done);
    const request={kind:'delete' as const,event,original:event};
    expect(await f.componentInstance.submitMutation(request)).toBeNull();expect(handler).not.toHaveBeenCalled();
    expect(f.componentInstance.editError()).toContain('Confirm');
    await f.componentInstance.submitMutation(request,true);expect(handler).toHaveBeenCalledTimes(1);expect(done).toHaveBeenCalledTimes(1);
    f.nativeElement.querySelector('.scheduler-event').click();expect(f.componentInstance.previewEvent()).toBeNull();f.destroy();
  });
  it('blocks overlapping external submissions and applies policy before persistence', async () => {
    const f=await create();let resolve!:(value:NgbSchedulerEvent)=>void;
    const handler=jest.fn(()=>new Promise<typeof event>(r=>resolve=r));f.componentRef.setInput('mutationHandler',handler);f.detectChanges();
    const request={kind:'update' as const,event:{...event,title:'Updated'},original:event};
    const saving=f.componentInstance.submitMutation(request);
    expect(f.componentInstance.mutationPending()).toBe(true);
    expect(await f.componentInstance.submitMutation(request)).toBeNull();expect(handler).toHaveBeenCalledTimes(1);
    resolve(request.event);await saving;expect(f.componentInstance.mutationPending()).toBe(false);
    f.componentRef.setInput('editPolicy',()=> 'Locked');f.detectChanges();
    expect(await f.componentInstance.submitMutation(request)).toBeNull();expect(f.componentInstance.editError()).toBe('Locked');expect(handler).toHaveBeenCalledTimes(1);f.destroy();
  });
  it('shows validation errors without rendering partial event data', async () => {
    const f = await create(); f.componentRef.setInput('events', [event, event]); f.detectChanges();
    expect(f.nativeElement.querySelector('[role=alert]').textContent).toContain('unique');
    expect(f.nativeElement.querySelector('.scheduler-event')).toBeNull();
  });
  it('cancels stale requests and ignores out-of-order completions', async () => {
    const f = await create(); const requests: Array<{ resolve: (events: readonly NgbSchedulerEvent[]) => void; signal: AbortSignal }> = [];
    f.componentRef.setInput('dataSource', (_range: unknown, signal: AbortSignal) => new Promise<readonly NgbSchedulerEvent[]>(resolve => requests.push({ resolve, signal })));
    f.detectChanges(); await Promise.resolve();
    f.componentInstance.navigate(1); f.detectChanges(); await Promise.resolve();
    expect(requests[0].signal.aborted).toBe(true);
    requests[1].resolve([{ ...event, start: '2026-12-08T09:00:00Z', end: '2026-12-08T10:00:00Z', title: 'Current' }]);
    await Promise.resolve(); await Promise.resolve(); f.detectChanges();
    requests[0].resolve([event]); await Promise.resolve(); await Promise.resolve(); f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Current'); expect(f.nativeElement.textContent).not.toContain('Review');
    f.destroy(); expect(requests[1].signal.aborted).toBe(true);
  });
});
