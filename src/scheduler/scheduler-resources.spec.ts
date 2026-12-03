import { schedulerResourceLanes } from './scheduler-resources';
import { NgbSchedulerEvent, NgbSchedulerResource } from './scheduler.types';
const resources: NgbSchedulerResource[]=[{key:'staff',label:'Staff',items:[{id:'a',label:'A'},{id:'b',label:'B'}]},{key:'room',label:'Room',items:[{id:'one',label:'One'},{id:'two',label:'Two'}]}];
const event:NgbSchedulerEvent={id:'1',title:'Review',start:'2026-12-02T09:00:00Z',end:'2026-12-02T10:00:00Z',resources:{staff:['a','b','a'],room:['one']}};
describe('resource normalization',()=>{
 it('keeps ordered combinations, empty lanes and original event identity',()=>{
  const lanes=schedulerResourceLanes(resources,{resources:['room','staff'],orientation:'horizontal'},[event]);
  expect(lanes).toHaveLength(4);expect(lanes[0].labels.map(x=>x.dimension)).toEqual(['Room','Staff']);
  expect(lanes[0].events).toEqual([event]);expect(lanes[0].events[0]).toBe(event);expect(lanes[1].events).toEqual([event]);expect(lanes[2].events).toEqual([]);
 });
 it('retains unknown and missing assignments without duplicating a lane event',()=>{
  const unknown={...event,resources:{staff:['a','deleted','missing']}};
  const lanes=schedulerResourceLanes(resources,{resources:['staff'],orientation:'vertical'},[unknown,{...event,id:'2',resources:{}}]);
  expect(lanes).toHaveLength(3);expect(lanes[2].assignments).toEqual({staff:null});expect(lanes[2].events).toHaveLength(2);
 });
 it('rejects invalid definitions, dimensions and unbounded products',()=>{
  expect(()=>schedulerResourceLanes([...resources,resources[0]],undefined,[])).toThrow('unique');
  expect(()=>schedulerResourceLanes(resources,{resources:['missing'],orientation:'vertical'},[])).toThrow('Unknown');
  expect(()=>schedulerResourceLanes(resources,{resources:['staff','staff'],orientation:'vertical'},[])).toThrow('unique');
  const large=resources.map(r=>({...r,items:Array.from({length:11},(_,i)=>({id:String(i),label:String(i)}))}));
  expect(()=>schedulerResourceLanes(large,{resources:['staff','room'],orientation:'horizontal'},[])).toThrow('100');
 });
});
