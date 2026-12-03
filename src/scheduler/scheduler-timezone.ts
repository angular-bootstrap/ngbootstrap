/** Result of resolving a local date/time, without silently choosing a DST occurrence. */
export interface NgbSchedulerTimeResolution {
  kind: 'unique' | 'gap' | 'fold';
  /** Sorted exact instants. Empty for a gap; two or more for a fold. */
  instants: readonly string[];
}
/** Repeated times require an explicit choice; nonexistent times are always rejected. */
export type NgbSchedulerTimeChoice = 'reject' | 'earlier' | 'later';
function formatter(timeZone:string):Intl.DateTimeFormat {
  if(typeof timeZone!=='string' || !timeZone.trim())throw new Error('Choose a valid timezone.');
  try {return new Intl.DateTimeFormat('en-US-u-ca-iso8601-hc-h23-nu-latn',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});}
  catch {throw new Error('Choose a valid timezone.');}
}
function project(time:number,format:Intl.DateTimeFormat):string {
  const parts=format.formatToParts(time),get=(key:string)=>parts.find(p=>p.type===key)!.value;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}.${String(new Date(time).getUTCMilliseconds()).padStart(3,'0')}`;
}
/** Project an explicit-offset instant to local ISO fields, independently of the host timezone. */
export function ngbSchedulerLocalTime(instant:string,timeZone:string):string {
  if(!/(Z|[+-]\d{2}:\d{2})$/.test(instant) || !Number.isFinite(Date.parse(instant)))throw new Error('Provide an explicit-offset instant.');
  return project(Date.parse(instant),formatter(timeZone));
}
/** Resolve ISO local fields for 2000–2100 using whole-minute offsets; no gap normalization. */
export function ngbSchedulerResolveTime(local:string,timeZone:string):NgbSchedulerTimeResolution {
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(local))throw new Error('Use a local ISO date and time without an offset.');
  const time=Date.parse(local+'Z'),canonical=Number.isFinite(time)?new Date(time).toISOString().slice(0,-1):'';
  const normalized=local.length===16?local+':00.000':local.includes('.')?local.padEnd(23,'0'):local+'.000';
  if(canonical!==normalized || +local.slice(0,4)<2000 || +local.slice(0,4)>2100)throw new Error('Choose a valid local date/time from 2000 through 2100.');
  const format=formatter(timeZone),instants:string[]=[];
  // Enumerating bounded offsets also handles non-hour transitions and skipped dates.
  // This runs on explicit conversion/save, never in calendar rendering hot paths.
  for(let offset=1440;offset>=-1440;offset--){
    const candidate=time-offset*60000;
    if(project(candidate,format)===canonical)instants.push(new Date(candidate).toISOString());
  }
  return {kind:instants.length===0?'gap':instants.length===1?'unique':'fold',instants};
}
/** Resolve one exact instant; reject is the default, and no choice can normalize a gap. */
export function ngbSchedulerInstant(local:string,timeZone:string,choice:NgbSchedulerTimeChoice='reject'):string {
  if(!['reject','earlier','later'].includes(choice))throw new Error('Choose reject, earlier or later.');
  const result=ngbSchedulerResolveTime(local,timeZone);
  if(result.kind==='gap')throw new Error(`This local time does not exist in ${timeZone}. Choose another time.`);
  if(result.kind==='fold' && choice==='reject')throw new Error(`This local time occurs twice in ${timeZone}. Choose earlier or later.`);
  return result.instants[choice==='later'?result.instants.length-1:0];
}
