import { schedulerAxis } from './scheduler-axis';
import { schedulerSlotRange } from './scheduler-selection';
const defaults = {startHour:8,endHour:18,slotMinutes:60,pixelsPerMinute:1.5};
describe('Scheduler time axis', () => {
  it('preserves defaults and gives explicit boundaries precedence', () => {
    expect(schedulerAxis(defaults).slots).toHaveLength(10);
    const axis = schedulerAxis({...defaults,startTime:'08:15',endTime:'09:05',slotDuration:60,slotDivisions:2});
    expect(axis.slots.map(s=>s.time)).toEqual(['08:15','08:45']);
    expect(axis.slots[1]).toMatchObject({top:45,height:30,major:false});
    expect(axis.height).toBe(75);
    const slot={date:'2026-12-02',time:'08:45',timeZone:'UTC'};
    expect(schedulerSlotRange(slot,slot,axis.interval,axis.end).end.time).toBe('09:05');
  });
  it('scales geometry without changing civil times and accepts exclusive midnight', () => {
    const axis=schedulerAxis({...defaults,startTime:'23:15',endTime:'24:00',slotDuration:30,slotDivisions:2,pixelsPerMinute:2});
    expect(axis.slots.map(s=>s.time)).toEqual(['23:15','23:30','23:45']);
    expect(axis.height).toBe(90);
  });
  it.each([
    {startTime:'8:15'}, {startTime:'24:00'}, {endTime:'08:00'},
    {slotDuration:30,slotDivisions:4}, {slotDivisions:0}, {pixelsPerMinute:Infinity},
    {startTime:'00:00',endTime:'24:00',slotDuration:1},
  ])('rejects invalid or unbounded axes %j', options => {
    expect(()=>schedulerAxis({...defaults,...options})).toThrow();
  });
});
