import { schedulerSlotRange } from './scheduler-selection';
describe('Civil slot ranges', () => {
  const slot=(date:string,time:string)=>({date,time,timeZone:'UTC'});
  it('normalizes backwards selection and includes the final slot',()=>{
    expect(schedulerSlotRange(slot('2026-12-02','10:00'),slot('2026-12-01','09:00'),30)).toEqual({start:slot('2026-12-01','09:00'),end:slot('2026-12-02','10:30')});
  });
  it('rolls an exclusive midnight end into the next year',()=>{
    expect(schedulerSlotRange(slot('2026-12-31','23:30'),slot('2026-12-31','23:30'),30).end).toEqual(slot('2027-01-01','00:00'));
  });
});
