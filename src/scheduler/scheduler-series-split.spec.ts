import { NgbSchedulerSeries, ngbSchedulerExpandSeries, ngbSchedulerSplitSeries } from './scheduler-recurrence';
import { schedulerPersistSeriesSplit } from './scheduler-series-split';
const series:NgbSchedulerSeries={id:'s',start:'2026-12-01T09:00',end:'2026-12-01T10:00',timeZone:'UTC',event:{title:'Review'},rule:{frequency:'daily',interval:1,count:5},gap:'skip',fold:'later'};
const range={start:'2026-12-01',end:'2026-12-10',timeZone:'UTC'};
describe('This-and-following series split',()=>{
 it('keeps the prefix and remaining count without duplicating a boundary',()=>{
  const result=ngbSchedulerSplitSeries(series,'2026-12-03T09:00:00.000','next');if(result.kind!=='update')throw new Error('Expected update');
  expect(result.before?.rule.until).toBe('2026-12-02');expect(result.following.rule.count).toBe(3);
  expect(ngbSchedulerExpandSeries([result.before!,result.following],range).map(e=>e.start)).toEqual(ngbSchedulerExpandSeries([series],range).map(e=>e.start));expect(series.rule.count).toBe(5);
  expect(ngbSchedulerSplitSeries(series,'2026-12-01T09:00:00.000',null).before).toBeUndefined();
  expect(ngbSchedulerSplitSeries(series,'2026-12-05T09:00:00.000',null).before?.rule.until).toBe('2026-12-04');
 });
 it('partitions moved overrides by original identity and migrates later exception ownership',()=>{
  const source={...series,exceptions:[{originalStart:'2026-12-02T09:00:00.000',event:{id:'old',title:'Earlier moved',start:'2026-12-07T11:00:00Z',end:'2026-12-07T12:00:00Z'}},{originalStart:'2026-12-03T09:00:00.000'},{originalStart:'2026-12-04T09:00:00.000',event:{id:'old2',title:'Later moved',start:'2026-12-02T11:00:00Z',end:'2026-12-02T12:00:00Z'}}]};
  const result=ngbSchedulerSplitSeries(source,'2026-12-03T09:00:00.000','next');if(result.kind!=='update')throw new Error('Expected update');
  expect(result.before?.exceptions).toHaveLength(1);expect(result.following.exceptions).toHaveLength(2);expect(result.following.exceptions![1].event!.recurrence?.seriesId).toBe('next');
  expect(ngbSchedulerExpandSeries([result.before!,result.following],range).filter(e=>e.title.includes('moved'))).toHaveLength(2);
  expect(()=>ngbSchedulerSplitSeries(source,'2026-12-03T09:00:00.000','next',{start:'2026-12-03T10:00',end:'2026-12-03T11:00'})).toThrow('no longer matches');
  const reset=ngbSchedulerSplitSeries(source,'2026-12-03T09:00:00.000','next',{start:'2026-12-03T10:00',end:'2026-12-03T11:00'},true);expect(reset.before?.exceptions).toHaveLength(1);expect(reset.kind==='update'&&reset.following.exceptions).toEqual([]);
 });
 it.each([
  {rule:{frequency:'weekly' as const,interval:2,weekdays:[1,3],count:8},start:'2026-11-30T09:00',end:'2026-11-30T10:00',boundary:'2026-12-14T09:00:00.000'},
  {rule:{frequency:'monthly' as const,interval:1,count:6},start:'2026-01-31T09:00',end:'2026-01-31T10:00',boundary:'2026-05-31T09:00:00.000'},
  {rule:{frequency:'yearly' as const,interval:1,count:3,ordinal:{weekday:1,position:1 as const}},start:'2026-01-05T09:00',end:'2026-01-05T10:00',boundary:'2027-01-04T09:00:00.000'},
 ])('retains interval/ordinal semantics for $rule.frequency',({boundary,...config})=>{
  const source={...series,...config};const split=ngbSchedulerSplitSeries(source,boundary,'next');if(split.kind!=='update')throw new Error('Expected update');
  const query={start:boundary.slice(0,10),end:boundary.slice(0,4)+'-12-31',timeZone:'UTC'};
  expect(ngbSchedulerExpandSeries([split.following],query).map(e=>e.start)).toEqual(ngbSchedulerExpandSeries([source],query).map(e=>e.start));
 });
 it('counts skipped DST candidates and preserves exclusive all-day duration',()=>{
  const source={...series,start:'2026-03-07T02:30',end:'2026-03-07T03:30',timeZone:'America/Chicago',rule:{frequency:'daily' as const,interval:1,count:5}};
  const split=ngbSchedulerSplitSeries(source,'2026-03-09T02:30:00.000','next');expect(split.kind==='update'&&split.following.rule.count).toBe(3);
  const allDay=ngbSchedulerSplitSeries({...series,start:'2026-12-01',end:'2026-12-03',event:{title:'Window',allDay:true}},'2026-12-03','next');expect(allDay.kind==='update'&&allDay.following.end).toBe('2026-12-05');
 });
 it('rejects invalid boundaries, existing identity and forged prefix history before persistence',async()=>{
  expect(()=>ngbSchedulerSplitSeries(series,'2026-12-03T10:00:00.000','next')).toThrow('boundary');expect(()=>ngbSchedulerSplitSeries(series,'2026-12-06T09:00:00.000','next')).toThrow('boundary');expect(()=>ngbSchedulerSplitSeries(series,'2026-12-03T09:00:00.000','s')).toThrow('new unique ID');
  const split=ngbSchedulerSplitSeries(series,'2026-12-03T09:00:00.000','next'),handler=jest.fn();
  await expect(schedulerPersistSeriesSplit({...split,before:undefined},handler,undefined,new AbortController().signal)).rejects.toThrow('history');expect(handler).not.toHaveBeenCalled();
 });
 it('isolates policies, emits one transaction and ignores late aborted success',async()=>{
  const split=ngbSchedulerSplitSeries(series,'2026-12-03T09:00:00.000','next'),handler=jest.fn(async()=>undefined);
  const saved=await schedulerPersistSeriesSplit(split,handler,r=>{r.original.event.title='Changed';return null;},new AbortController().signal);expect(saved.original.event.title).toBe('Review');expect(handler).toHaveBeenCalledTimes(1);
  let finish!:()=>void;const controller=new AbortController();const pending=schedulerPersistSeriesSplit(split,()=>new Promise<void>(r=>finish=r),undefined,controller.signal);controller.abort();finish();await expect(pending).rejects.toThrow('cancelled');
 });
});
