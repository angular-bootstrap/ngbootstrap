import { schedulerPersistSeries, NgbSchedulerSeriesMutation } from './scheduler-series-mutation';
import { NgbSchedulerSeries } from './scheduler-recurrence';
const series:NgbSchedulerSeries={id:'s',start:'2026-12-02T09:00',end:'2026-12-02T10:00',timeZone:'UTC',event:{title:'Review'},rule:{frequency:'daily',interval:1,count:3},gap:'skip',fold:'later'};
const request=():NgbSchedulerSeriesMutation=>({kind:'update',series,original:series,occurrence:{seriesId:'s',originalStart:'2026-12-02T09:00:00.000'}});
describe('Series persistence',()=>{
 it('isolates nested policy mutations and requires the saved identity',async()=>{
  const handler=jest.fn(async r=>r.series);const result=await schedulerPersistSeries(request(),handler,r=>{r.series.rule.count=10;return null;},new AbortController().signal);
  expect(result.series.rule.count).toBe(3);expect(series.rule.count).toBe(3);expect(handler).toHaveBeenCalledTimes(1);
  await expect(schedulerPersistSeries(request(),async()=>({...series,id:'other'}),undefined,new AbortController().signal)).rejects.toThrow('original ID');
 });
 it('rejects policy before persistence and checks deletion against original',async()=>{
  const handler=jest.fn();await expect(schedulerPersistSeries({...request(),kind:'delete',series:{...series,event:{title:'Forged'}}},handler,r=>r.series.event.title==='Review'?'Protected':null,new AbortController().signal)).rejects.toThrow('Protected');expect(handler).not.toHaveBeenCalled();
 });
 it('preserves exceptions and rejects rule changes that orphan them unless reset explicitly',async()=>{
  const original={...series,exceptions:[{originalStart:'2026-12-03T09:00:00.000'}]},handler=jest.fn(async r=>r.series);
  await expect(schedulerPersistSeries({...request(),original,series:{...original,rule:{...original.rule,interval:2}}},handler,undefined,new AbortController().signal)).rejects.toThrow('no longer matches');expect(handler).not.toHaveBeenCalled();
  const saved=await schedulerPersistSeries({...request(),original,series:{...original,rule:{...original.rule,interval:2},exceptions:[]}},handler,undefined,new AbortController().signal);
  expect(saved.series.exceptions).toEqual([]);expect(original.exceptions).toHaveLength(1);expect(handler).toHaveBeenCalledTimes(1);
 });
 it('ignores aborted late success',async()=>{
  let resolve!:(s:NgbSchedulerSeries)=>void;const controller=new AbortController();const save=schedulerPersistSeries(request(),()=>new Promise(r=>resolve=r),undefined,controller.signal);controller.abort();resolve(series);await expect(save).rejects.toThrow('cancelled');
 });
});
