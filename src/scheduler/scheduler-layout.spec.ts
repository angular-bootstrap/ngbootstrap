import { schedulerLayout, schedulerAllDayLayout } from './scheduler-layout';
const event = (id: string, start: string, end: string) => ({id,title:id,start:`2026-12-01T${start}:00Z`,end:`2026-12-01T${end}:00Z`});
describe('Scheduler time geometry', () => {
  it('positions and sizes events by minutes, reuses adjacent lanes and separates clusters', () => {
    const items = schedulerLayout([event('a','08:30','10:00'),event('b','09:00','09:30'),event('c','09:30','10:00'),event('d','10:00','11:00')], '2026-12-01','UTC',8,18);
    expect(items.map(i=>[i.event.id,i.top,i.height,i.column,i.columns])).toEqual([
      ['a',30,90,0,2],['b',60,30,1,2],['c',90,30,1,2],['d',120,60,0,1],
    ]);
  });
  it('clips visible hours and marks continuation without mutating records', () => {
    const source = Object.freeze(event('long','07:30','19:00'));
    const [item] = schedulerLayout([source], '2026-12-01','UTC',8,18);
    expect([item.top,item.height,item.continuesBefore,item.continuesAfter]).toEqual([0,600,true,true]);
    expect(item.event).toBe(source);
  });
  it('splits overnight events and omits exclusive midnight endpoints', () => {
    const overnight = {id:'night',title:'Night',start:'2026-12-01T22:00:00Z',end:'2026-12-02T02:00:00Z'};
    expect(schedulerLayout([overnight],'2026-12-02','UTC',0,24)[0].height).toBe(120);
    expect(schedulerLayout([{...overnight,end:'2026-12-02T00:00:00Z'}],'2026-12-02','UTC',0,24)).toEqual([]);
  });
  it('leaves backwards DST wall-clock spans for the exception list', () => {
    const fold = {id:'fold',title:'Fold',start:'2026-11-01T06:45:00Z',end:'2026-11-01T07:15:00Z'};
    expect(schedulerLayout([fold],'2026-11-01','America/Chicago',0,24)).toEqual([]);
  });
});

describe('All-day span packing', () => {
  const event = (id: string, start: string, end: string) => ({id,title:id,start,end,allDay:true});
  it('packs overlapping spans into distinct rows and reuses a row at exclusive boundaries', () => {
    const dates = ['2026-12-01','2026-12-02','2026-12-03'];
    const spans = schedulerAllDayLayout([event('a',dates[0],dates[2]),event('b',dates[1],'2026-12-04'),event('c',dates[2],'2026-12-04')],dates);
    expect(spans.map(s=>[s.event.id,s.startColumn,s.columnSpan,s.row])).toEqual([['a',0,2,0],['b',1,2,1],['c',2,1,0]]);
  });
  it('clips both ends and does not duplicate a multi-day event across adjacent dates', () => {
    const spans = schedulerAllDayLayout([event('a','2026-11-30','2026-12-05')],['2026-12-01','2026-12-02','2026-12-03']);
    expect(spans).toHaveLength(1);
    expect([spans[0].columnSpan,spans[0].continuesBefore,spans[0].continuesAfter]).toEqual([3,true,true]);
  });
  it('splits around hidden workdays and excludes events on hidden days only', () => {
    const spans=schedulerAllDayLayout([event('a','2026-12-01','2026-12-05'),event('hidden','2026-12-02','2026-12-03')],['2026-12-01','2026-12-03']);
    expect(spans.map(s=>[s.event.id,s.startColumn,s.columnSpan])).toEqual([['a',0,1],['a',1,1]]);
    expect(spans[0].continuesAfter).toBe(true); expect(spans[1].continuesBefore).toBe(true);
  });
});
