import { schedulerRange } from './scheduler-date';
import { schedulerYear } from './scheduler-year';

describe('Scheduler year calendar', () => {
  const range = schedulerRange('2028-02-29','year','America/Chicago',1);
  it('aligns leap-year months and localizes their headings', () => {
    const {weekdays,months} = schedulerYear(range,[],1,'fr-FR');
    expect(range).toMatchObject({start:'2028-01-01',end:'2029-01-01'});
    expect(weekdays[0]).toMatch(/^lun/);
    expect(months).toHaveLength(12);
    expect(months[1]).toMatchObject({label:'février',offset:1});
    expect(months[1].days).toHaveLength(29);
    expect(months[1].days[28].count).toBe(0);
  });
  it('clips spans, counts overlaps and respects local midnight and exclusive all-day ends', () => {
    const events = [
      {id:'carry',title:'Opening',allDay:true,start:'2027-12-20',end:'2028-01-03'},
      {id:'overnight',title:'Closing',start:'2028-01-02T05:00:00Z',end:'2028-01-03T06:00:00Z'},
      {id:'end',title:'Closing',allDay:true,start:'2028-12-31',end:'2029-01-02'},
      {id:'outside',title:'Prior',allDay:true,start:'2027-12-20',end:'2028-01-01'},
    ];
    const {months} = schedulerYear(range,events,0,'en-US');
    expect(months[0].days.slice(0,3).map(d=>d.count)).toEqual([2,2,0]);
    expect(months[11].days[30].count).toBe(1);
  });
});
