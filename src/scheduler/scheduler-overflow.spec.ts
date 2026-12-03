import { schedulerOverflow } from './scheduler-overflow';
import { SchedulerPlacement } from './scheduler-layout';
const item:SchedulerPlacement={event:{id:'one',title:'Event',start:'2026-12-01T09:00:00Z',end:'2026-12-01T10:00:00Z'},top:0,height:60,column:0,columns:4,continuesBefore:false,continuesAfter:false};
describe('Scheduler overflow',()=>{
  it('preserves short/dense events in overflow without inflating time geometry',()=>{
    const short={...item,event:{...item.event,id:'short'},height:5};
    const dense={...item,event:{...item.event,id:'dense'},column:3};
    const result=schedulerOverflow([item,short,dense],1.5,3);
    expect(result.shown[0].columns).toBe(3); expect(result.shown[0].height).toBe(60);
    expect(result.hidden.map(p=>p.event.id)).toEqual(['short','dense']);
    expect(item.columns).toBe(4);
  });
  it('bounds rendered cards per day and retains every extra event',()=>{
    const result=schedulerOverflow(Array.from({length:150},(_,i)=>({...item,event:{...item.event,id:String(i)}})),1.5,3);
    expect(result.shown).toHaveLength(100);expect(result.hidden).toHaveLength(50);
  });
});
