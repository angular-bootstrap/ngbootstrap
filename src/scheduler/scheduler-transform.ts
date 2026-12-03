import { NgbSchedulerEvent } from './scheduler.types';
import { schedulerCloneEvent } from './scheduler-mutation';
import { ngbSchedulerLocalTime, ngbSchedulerInstant } from './scheduler-timezone';

function axisStamp(instant:string, zone:string):number {
  return zone==='UTC' ? Date.parse(instant) : Date.parse(ngbSchedulerLocalTime(instant,zone)+'Z');
}

/** Resolve the dragged endpoint on the display axis. Moving preserves elapsed duration. */
export function schedulerTransform(event:NgbSchedulerEvent,minutes:number,resize:boolean|'start'=false,zone='UTC'):NgbSchedulerEvent {
  if(!Number.isInteger(minutes)) throw new Error('Choose a whole-minute offset.');
  if(event.allDay && minutes%1440!==0) throw new Error('All-day appointments require whole-day steps.');
  let delta=minutes*60000;
  if(delta && !event.allDay && zone!=='UTC'){
    const endpoint=resize===true ? event.end : event.start;
    const target=new Date(axisStamp(endpoint,zone)+delta).toISOString().slice(0,-1);
    delta=Date.parse(ngbSchedulerInstant(target,zone))-Date.parse(endpoint);
  }
  const start=Date.parse(event.start)+(resize===true?0:delta);
  const end=Date.parse(event.end)+(resize==='start'?0:delta);
  if(!Number.isFinite(start) || !Number.isFinite(end) || end<=start) throw new Error('The end must remain after the start.');
  return {...schedulerCloneEvent(event),start:event.allDay?new Date(start).toISOString().slice(0,10):new Date(start).toISOString(),end:event.allDay?new Date(end).toISOString().slice(0,10):new Date(end).toISOString()};
}

/** Display-zone draft geometry, clipped to the visible day's time axis. */
export function schedulerTransformPlacement(event:NgbSchedulerEvent,date:string,startMinute:number,endMinute:number,zone='UTC'):{top:number;height:number}|null {
  const midnight=Date.parse(`${date}T00:00:00Z`);
  const start=Math.max(startMinute,(axisStamp(event.start,zone)-midnight)/60000);
  const end=Math.min(endMinute,(axisStamp(event.end,zone)-midnight)/60000);
  return end>start?{top:start-startMinute,height:end-start}:null;
}


/** Assignment order has no meaning; empty and missing dimensions are equivalent. */
export function schedulerSameAssignments(a:NgbSchedulerEvent['resources'],b:NgbSchedulerEvent['resources']):boolean {
  const keys=Array.from(new Set([...Object.keys(a??{}),...Object.keys(b??{})]));
  return keys.every(key=>JSON.stringify(Array.from(new Set(a?.[key]??[])).sort())===JSON.stringify(Array.from(new Set(b?.[key]??[])).sort()));
}

/** Move one grouped occurrence, preserving other assignments and ungrouped dimensions. */
export function schedulerDropAssignments(event:NgbSchedulerEvent,source:Readonly<Record<string,string|null>>,target:Readonly<Record<string,string|null>>):NgbSchedulerEvent {
  const result=schedulerCloneEvent(event),resources={...result.resources};
  for(const key of Object.keys(target)) {
    if(source[key]===target[key])continue;
    const values=(resources[key]??[]).filter(id=>id!==source[key]);
    if(target[key]!==null)values.push(target[key]!);
    resources[key]=Array.from(new Set(values));
  }
  return {...result,resources};
}
