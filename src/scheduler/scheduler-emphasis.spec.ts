import { schedulerOngoing, schedulerNonBusiness } from './scheduler-emphasis';
describe('Scheduler emphasis', () => {
  it('uses inclusive start and exclusive end for timed and all-day events', () => {
    const events=[{id:'timed',title:'Review',start:'2026-12-02T10:00:00Z',end:'2026-12-02T11:00:00Z'}, {id:'all',title:'Window',start:'2026-12-02',end:'2026-12-03',allDay:true}];
    expect([...schedulerOngoing(events,Date.parse('2026-12-02T10:00:00Z'),'2026-12-02')]).toEqual(['timed','all']);
    expect([...schedulerOngoing(events,Date.parse('2026-12-02T11:00:00Z'),'2026-12-03')]).toEqual([]);
  });
  it('clips non-business shading to the axis and shades nonworking days fully', () => {
    expect(schedulerNonBusiness('2026-12-02',480,1080,555,1005,[1,2,3,4,5])).toEqual([{top:0,height:75},{top:525,height:75}]);
    expect(schedulerNonBusiness('2026-12-06',480,1080,540,1020,[1,2,3,4,5])).toEqual([{top:0,height:600}]);
    expect(schedulerNonBusiness('2026-12-02',600,900,540,1020,[3])).toEqual([]);
  });
});
