import { schedulerRange } from './scheduler-date';
import { schedulerTimeline, schedulerTimelinePage } from './scheduler-timeline';

describe('Scheduler Timeline', () => {
  it('distinguishes repeated hours and clips appointments to elapsed time', () => {
    const range = schedulerRange('2026-11-01','timeline-day','America/Chicago',1);
    const event = {id:'shift',title:'Shift change',start:'2026-11-01T01:30:00-05:00',end:'2026-11-01T01:30:00-06:00'};
    const {bands,bars} = schedulerTimeline(range,[event],[0],'en-US');
    expect(bands).toHaveLength(25);
    expect(bands[1].label).not.toEqual(bands[2].label);
    expect(bars[0]).toMatchObject({left:1.5,right:2.5,event});
    expect(schedulerTimeline({...range,start:'2026-03-08',end:'2026-03-09'},[],[],'en-US').bands).toHaveLength(23);
  });
  it('aligns week and month ranges and omits hidden-only events', () => {
    const week = schedulerRange('2026-12-31','timeline-week','UTC',1);
    const month = schedulerRange('2026-12-31','timeline-month','UTC',1);
    expect(week).toMatchObject({start:'2026-12-28',end:'2027-01-04'});
    expect(month).toMatchObject({start:'2026-12-01',end:'2027-01-01'});
    const events = [
      {id:'window',title:'Review',start:'2026-12-20',end:'2027-01-10',allDay:true},
      {id:'weekend',title:'Weekly close',start:'2027-01-02',end:'2027-01-03',allDay:true},
    ];
    const {bars,bands} = schedulerTimeline(week,events,[0,6],'en-US');
    expect(bands).toHaveLength(5);
    expect(bars).toEqual([{event:events[0],left:0,right:5}]);
  });
  it('packs touching intervals on one row and bounds a dense page', () => {
    const event = {id:'1',title:'Shift',start:'2026-12-01',end:'2026-12-02',allDay:true};
    const bars = Array.from({length:15},(_,i)=>({event,left:i<2?0:i,right:i<2?2:i+1}));
    expect(schedulerTimelinePage(bars,0).map(b=>b.row)).toEqual([0,1,0,0,0,0,0,0,0,0,0,0]);
    expect(schedulerTimelinePage(bars,1)).toHaveLength(3);
  });
});
