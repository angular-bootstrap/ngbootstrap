import { NgbSchedulerSeriesCreation, schedulerPersistSeriesCreation } from './scheduler-series-creation';
import { NgbSchedulerSeries } from './scheduler-recurrence';
const series:NgbSchedulerSeries={id:'new-series',start:'2026-12-03T09:00',end:'2026-12-03T10:00',timeZone:'UTC',event:{title:'Review',resources:{staff:['maya']}},rule:{frequency:'daily',interval:1,count:3},gap:'reject',fold:'reject'};
const original={id:'one-off',title:'Review',start:'2026-12-03T09:00:00Z',end:'2026-12-03T10:00:00Z'};
describe('Series creation transaction',()=>{
 it('isolates policy/handler data and returns one atomic conversion',async()=>{
  const request:NgbSchedulerSeriesCreation={kind:'convert',series,original};
  const handler=jest.fn(async r=>r.series);
  const result=await schedulerPersistSeriesCreation(request,handler,r=>{r.series.rule.count=9;if(r.kind==='convert')r.original.title='Mutated';return null;},new AbortController().signal);
  expect(handler).toHaveBeenCalledTimes(1);expect(handler.mock.calls[0][0]).toMatchObject({kind:'convert',original,series:{rule:{count:3}}});expect(result.kind).toBe('convert');expect(original.title).toBe('Review');
 });
 it('rejects generated occurrences, exceptions and invalid rules before calling the handler',async()=>{
  const handler=jest.fn();const signal=new AbortController().signal;
  await expect(schedulerPersistSeriesCreation({kind:'convert',series,original:{...original,recurrence:{seriesId:'other',originalStart:'2026-12-03T09:00:00.000'}}},handler,undefined,signal)).rejects.toThrow('one-off');
  await expect(schedulerPersistSeriesCreation({kind:'create',series:{...series,exceptions:[{originalStart:'2026-12-03T09:00:00.000'}]}},handler,undefined,signal)).rejects.toThrow('exceptions');
  await expect(schedulerPersistSeriesCreation({kind:'create',series:{...series,rule:{...series.rule,interval:0}}},handler,undefined,signal)).rejects.toThrow('interval');expect(handler).not.toHaveBeenCalled();
 });
 it('enforces policy, allocated identity and aborts late completion',async()=>{
  const request:NgbSchedulerSeriesCreation={kind:'create',series},handler=jest.fn();
  await expect(schedulerPersistSeriesCreation(request,handler,()=> 'Protected',new AbortController().signal)).rejects.toThrow('Protected');expect(handler).not.toHaveBeenCalled();
  await expect(schedulerPersistSeriesCreation(request,async()=>({...series,id:'changed'}),undefined,new AbortController().signal)).rejects.toThrow('allocated ID');
  let finish!:(s:NgbSchedulerSeries)=>void;const controller=new AbortController();const pending=schedulerPersistSeriesCreation(request,()=>new Promise(r=>finish=r),undefined,controller.signal);controller.abort();finish(series);await expect(pending).rejects.toThrow('cancelled');
 });
});
