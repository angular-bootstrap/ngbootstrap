import { schedulerTransform, schedulerTransformPlacement, schedulerDropAssignments } from './scheduler-transform';
describe('Scheduler timed transforms',()=>{
 const event={id:'a',title:'Review',start:'2026-12-02T09:00:00Z',end:'2026-12-02T10:00:00Z',resources:{staff:['a']}};
 it('moves to the same local hour across DST and preserves elapsed duration',()=>{
  const original={...event,start:'2026-03-07T15:00:00Z',end:'2026-03-07T16:00:00Z'};
  const moved=schedulerTransform(original,1440,false,'America/Chicago');
  expect(moved.start).toBe('2026-03-08T14:00:00.000Z');
  expect(moved.end).toBe('2026-03-08T15:00:00.000Z');
  expect(schedulerTransformPlacement(moved,'2026-03-08',480,720,'America/Chicago')).toEqual({top:60,height:60});
 });
 it('rejects missing move targets and repeated resize targets',()=>{
  expect(()=>schedulerTransform({...event,start:'2026-03-08T07:30:00Z'},60,false,'America/Chicago')).toThrow('does not exist');
  expect(()=>schedulerTransform({...event,end:'2026-11-01T05:30:00Z'},60,true,'America/Chicago')).toThrow('twice');
 });
 it('moves across dates without changing duration or the original',()=>{
  const moved=schedulerTransform(event,1440);expect(moved.start).toBe('2026-12-03T09:00:00.000Z');expect(moved.end).toBe('2026-12-03T10:00:00.000Z');expect(event.start).toContain('12-02');expect(moved.resources).not.toBe(event.resources);
 });
 it('resizes only the exclusive end and rejects zero-length or all-day changes',()=>{
  const resized=schedulerTransform(event,30,true);expect(resized.start).toBe('2026-12-02T09:00:00.000Z');expect(resized.end).toContain('10:30');
  expect(()=>schedulerTransform(event,-60,true)).toThrow('after');expect(()=>schedulerTransform({...event,allDay:true},30)).toThrow('whole-day');
 });
});

describe('UTC draft preview geometry',()=>{
 const event={id:'a',title:'Overnight',start:'2026-12-02T23:30:00Z',end:'2026-12-03T01:30:00Z'};
 it('clips overnight segments and omits dates outside the interval',()=>{
  expect(schedulerTransformPlacement(event,'2026-12-02',480,1440)).toEqual({top:930,height:30});
  expect(schedulerTransformPlacement(event,'2026-12-03',60,1080)).toEqual({top:0,height:30});
  expect(schedulerTransformPlacement(event,'2026-12-04',0,1440)).toBeNull();
 });
});

describe('start-edge transforms',()=>{
 const event={id:'start',title:'Review',start:'2026-12-02T00:30:00Z',end:'2026-12-02T01:30:00Z'};
 it('preserves the end while extending across midnight',()=>{
  const result=schedulerTransform(event,-60,'start');expect(result.start).toBe('2026-12-01T23:30:00.000Z');expect(result.end).toBe('2026-12-02T01:30:00.000Z');
 });
 it('rejects a start equal to or beyond the exclusive end',()=>{
  expect(()=>schedulerTransform(event,60,'start')).toThrow('after');expect(()=>schedulerTransform(event,90,'start')).toThrow('after');
 });
});

describe('all-day transforms',()=>{
 const event={id:'day',title:'Review window',allDay:true,start:'2026-12-02',end:'2026-12-04'};
 it('moves dates across months while preserving exclusive duration',()=>{
  expect(schedulerTransform(event,-2880)).toMatchObject({start:'2026-11-30',end:'2026-12-02',allDay:true});
 });
 it('resizes either date and requires at least one day',()=>{
  expect(schedulerTransform(event,1440,'start')).toMatchObject({start:'2026-12-03',end:'2026-12-04'});
  expect(schedulerTransform(event,1440,true)).toMatchObject({start:'2026-12-02',end:'2026-12-05'});
  expect(()=>schedulerTransform(event,-2880,true)).toThrow('after');
 });
});

describe('resource lane drops',()=>{
 const event={id:'shared',title:'Review',start:'2026-12-02',end:'2026-12-03',allDay:true,resources:{staff:['a','c'],room:['one'],metadata:['keep']}};
 it('replaces only source assignments across nested dimensions',()=>{
  expect(schedulerDropAssignments(event,{staff:'a',room:'one'},{staff:'b',room:'two'}).resources).toEqual({staff:['c','b'],room:['two'],metadata:['keep']});
  expect(event.resources.staff).toEqual(['a','c']);
 });
 it('removes the source for an unassigned target and preserves other selections',()=>{
  expect(schedulerDropAssignments(event,{staff:'a'},{staff:null}).resources!.staff).toEqual(['c']);
  expect(schedulerDropAssignments({...event,resources:{staff:[]}},{staff:null},{staff:'b'}).resources!.staff).toEqual(['b']);
 });
});
