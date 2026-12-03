import { NgbSchedulerEvent } from './scheduler.types';
import { schedulerAddDays, schedulerDate, schedulerValidateEvents } from './scheduler-date';
import { ngbSchedulerLocalTime, ngbSchedulerResolveTime } from './scheduler-timezone';
import { schedulerResourceLanes } from './scheduler-resources';
import { schedulerCloneEvent } from './scheduler-mutation';
/** Typed JSON subset, not an RFC5545 RRULE string. Missing count/until means unbounded series. */
export interface NgbSchedulerRecurrenceRule {
 frequency:'daily'|'weekly'|'monthly'|'yearly';
 interval:number;
 /** Weekly weekdays: Sunday=0. Defaults to the anchor weekday. */
 weekdays?:readonly number[];
 /** Monthly/yearly ordinal weekday. Omit to use the anchor's month day. */
 ordinal?:{weekday:number;position:1|2|3|4|5|-1};
 count?:number;
 /** Inclusive local date; mutually exclusive with count. */
 until?:string;
}
export interface NgbSchedulerOccurrence {seriesId:string;originalStart:string}
/** Missing event cancels the original occurrence; replacement keeps the original identity. */
export interface NgbSchedulerRecurrenceException {originalStart:string;event?:NgbSchedulerEvent}
export interface NgbSchedulerSeries {
 id:string;
 /** Local ISO start/end without offsets, or YYYY-MM-DD for all-day. */
 start:string;end:string;timeZone:string;
 event:Omit<NgbSchedulerEvent,'id'|'start'|'end'|'recurrence'|'timeZone'>;
 rule:NgbSchedulerRecurrenceRule;
 gap:'skip'|'reject';fold:'earlier'|'later'|'reject';
 exceptions?:readonly NgbSchedulerRecurrenceException[];
}
export interface NgbSchedulerRecurrenceRange {start:string;end:string;timeZone:string}
export function ngbSchedulerValidateRecurrence(rule:NgbSchedulerRecurrenceRule):void {
 if(!rule || Object.keys(rule).some(k=>!['frequency','interval','weekdays','ordinal','count','until'].includes(k)))throw new Error('Unsupported recurrence property.');
 if(!['daily','weekly','monthly','yearly'].includes(rule.frequency) || !Number.isInteger(rule.interval) || rule.interval<1 || rule.interval>366)throw new Error('Choose a frequency and interval from 1 to 366.');
 if(rule.count!==undefined && (!Number.isInteger(rule.count)||rule.count<1||rule.count>10000))throw new Error('Count must be 1–10,000.');
 if(rule.until!==undefined){schedulerDate(rule.until);if(rule.count!==undefined)throw new Error('Choose count or until, not both.');}
 if(rule.weekdays!==undefined && (rule.frequency!=='weekly'||!Array.isArray(rule.weekdays)||!rule.weekdays.length||new Set(rule.weekdays).size!==rule.weekdays.length||rule.weekdays.some(d=>!Number.isInteger(d)||d<0||d>6)))throw new Error('Choose unique weekly weekdays from 0 to 6.');
 if(rule.ordinal && (!['monthly','yearly'].includes(rule.frequency)||!Number.isInteger(rule.ordinal.weekday)||rule.ordinal.weekday<0||rule.ordinal.weekday>6||![1,2,3,4,5,-1].includes(rule.ordinal.position)||Object.keys(rule.ordinal).some(k=>!['weekday','position'].includes(k))))throw new Error('Choose a supported ordinal weekday.');
}
function localStamp(value:string,allDay:boolean):number {
 if(allDay){schedulerDate(value);return Date.parse(value+'T00:00:00Z');}
 const t=Date.parse(value+'Z');
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(value)||!Number.isFinite(t)||!new Date(t).toISOString().startsWith(value))throw new Error('Series times must be valid local ISO fields without an offset.');
 return t;
}
function matches(date:string,anchor:Date,rule:NgbSchedulerRecurrenceRule):boolean {
 const d=schedulerDate(date),days=(d.getTime()-Date.UTC(anchor.getUTCFullYear(),anchor.getUTCMonth(),anchor.getUTCDate()))/86400000;
 if(rule.frequency==='daily')return days%rule.interval===0;
 if(rule.frequency==='weekly')return Math.floor((days+(anchor.getUTCDay()+6)%7)/7)%rule.interval===0 && (rule.weekdays??[anchor.getUTCDay()]).includes(d.getUTCDay());
 const months=(d.getUTCFullYear()-anchor.getUTCFullYear())*12+d.getUTCMonth()-anchor.getUTCMonth();
 if(rule.frequency==='monthly'?months%rule.interval!==0:(d.getUTCFullYear()-anchor.getUTCFullYear())%rule.interval!==0||d.getUTCMonth()!==anchor.getUTCMonth())return false;
 if(!rule.ordinal)return d.getUTCDate()===anchor.getUTCDate();
 return d.getUTCDay()===rule.ordinal.weekday && (rule.ordinal.position===-1?new Date(d.getTime()+7*86400000).getUTCMonth()!==d.getUTCMonth():Math.ceil(d.getUTCDate()/7)===rule.ordinal.position);
}
function occurrenceId(seriesId:string,local:string):string {return 'ngb-recurring:'+encodeURIComponent(seriesId)+':'+encodeURIComponent(local);}
/** Expand at most 50 series into a range of at most 366 days; throws on >512 results or >100,000 scanned days. */
export function ngbSchedulerExpandSeries(series:readonly NgbSchedulerSeries[],range:NgbSchedulerRecurrenceRange):readonly NgbSchedulerEvent[] {
 const from=schedulerDate(range.start).getTime(),to=schedulerDate(range.end).getTime();
 if(range.start<'2000-01-01'||range.end>'2101-01-01')throw new Error('Recurrence query dates must be within 2000–2100.');
 if(to<=from||to-from>366*86400000)throw new Error('Choose an exclusive range of 1–366 days.');
 new Intl.DateTimeFormat('en',{timeZone:range.timeZone}).format(0);
 if(!Array.isArray(series)||series.length>50)throw new Error('Expand at most 50 series per request.');
 const ids=new Set<string>(),output:NgbSchedulerEvent[]=[];let work=0;
 const include=(event:NgbSchedulerEvent)=>{
  // Projection handles date boundaries in the query display zone without assuming 24-hour days.
  const first=event.allDay?event.start:ngbSchedulerLocalTime(event.start,range.timeZone).slice(0,10);
  const last=event.allDay?schedulerAddDays(event.end,-1):ngbSchedulerLocalTime(new Date(Date.parse(event.end)-1).toISOString(),range.timeZone).slice(0,10);
  if(first<range.end && last>=range.start){output.push(event);if(output.length>512)throw new Error('Too many occurrences; request a smaller range.');}
 };
 for(const s of series as readonly NgbSchedulerSeries[]){
  if(!s||typeof s.id!=='string'||!s.id||ids.has(s.id))throw new Error('Series require unique IDs.');ids.add(s.id);ngbSchedulerValidateRecurrence(s.rule);
  if(!['skip','reject'].includes(s.gap)||!['earlier','later','reject'].includes(s.fold))throw new Error('Choose explicit DST gap/fold policies.');
  new Intl.DateTimeFormat('en',{timeZone:s.timeZone}).format(0);
  const allDay=!!s.event.allDay,start=localStamp(s.start,allDay),end=localStamp(s.end,allDay),duration=end-start;
  if(duration<=0||duration>366*86400000||s.start.slice(0,4)<'2000'||s.start.slice(0,4)>'2100')throw new Error('Series need a positive duration up to 366 days and a 2000–2100 anchor.');
  if(s.rule.until && s.rule.until<s.start.slice(0,10))throw new Error('Until must not precede the series anchor.');
  const exceptions=s.exceptions??[];if(exceptions.length>1000)throw new Error('At most 1,000 exceptions per series.');
  const overrides=new Map<string,NgbSchedulerRecurrenceException>();
  for(const ex of exceptions){localStamp(ex.originalStart,allDay);if(overrides.has(ex.originalStart))throw new Error('Duplicate occurrence exception.');overrides.set(ex.originalStart,ex);}
  const probe:NgbSchedulerEvent={...s.event,id:s.id,start:allDay?s.start:new Date(start).toISOString(),end:allDay?s.end:new Date(end).toISOString()};schedulerValidateEvents([probe]);schedulerResourceLanes([],undefined,[probe]);
  const anchor=new Date(start),suffix=allDay?'':new Date(start).toISOString().slice(10,-1);
  const scanEnd=[schedulerAddDays(range.end,2),...exceptions.map(e=>schedulerAddDays(e.originalStart.slice(0,10),1))].sort().pop()!;
  let count=0;const seen=new Set<string>();
  for(let date=s.start.slice(0,10);date<scanEnd;date=schedulerAddDays(date,1)){
   if(++work>100000)throw new Error('Expansion work limit reached; use server-expanded data.');
   if(date>'2100-12-31'||s.rule.until && date>s.rule.until||s.rule.count!==undefined&&count>=s.rule.count)break;
   if(!matches(date,anchor,s.rule))continue;
   const local=date+suffix;count++;
   // Count includes matching civil candidates, including explicitly skipped gaps and cancellations.
   const exception=overrides.get(local);if(exception){seen.add(local);if(exception.event){schedulerValidateEvents([exception.event]);schedulerResourceLanes([],undefined,[exception.event]);include({...schedulerCloneEvent(exception.event),id:occurrenceId(s.id,local),recurrence:{seriesId:s.id,originalStart:local}});}continue;}
   const localEnd=new Date(Date.parse(date+'T00:00:00Z')+(start%86400000)+duration).toISOString().slice(0,allDay?10:-1);
   if(localEnd.slice(0,10)<schedulerAddDays(range.start,-2)||date>schedulerAddDays(range.end,1))continue;
   let eventStart=local,eventEnd=localEnd;
   if(!allDay){
    const resolve=(value:string)=>{const r=ngbSchedulerResolveTime(value,s.timeZone);if(r.kind==='gap'){if(s.gap==='skip')return null;throw new Error('Series crosses a nonexistent local time.');}if(r.kind==='fold'&&s.fold==='reject')throw new Error('Series crosses a repeated local time. Choose a fold policy.');return r.instants[s.fold==='later'?r.instants.length-1:0];};
    const a=resolve(local),b=resolve(localEnd);if(a===null||b===null)continue;eventStart=a;eventEnd=b;
   }
   const event:NgbSchedulerEvent={...s.event,id:occurrenceId(s.id,local),start:eventStart,end:eventEnd,timeZone:s.timeZone,recurrence:{seriesId:s.id,originalStart:local}};
   schedulerValidateEvents([event]);include(schedulerCloneEvent(event));
  }
  if([...overrides.keys()].some(k=>!seen.has(k)))throw new Error('An exception no longer matches the series rule; reconcile it before saving.');
 }
 return output.sort((a,b)=>a.start.localeCompare(b.start)||a.id.localeCompare(b.id));
}
/** Immutable cancellation/replacement for a known original occurrence; expansion validates membership. */
export function ngbSchedulerSetException(series:NgbSchedulerSeries,originalStart:string,event?:NgbSchedulerEvent):NgbSchedulerSeries {
 if(event)schedulerValidateEvents([event]);
 const canonical=series.event.allDay?originalStart:new Date(localStamp(originalStart,false)).toISOString().slice(0,-1);
 const candidate={...series,exceptions:[...(series.exceptions??[]).filter(e=>e.originalStart!==canonical),{originalStart:canonical,...(event?{event:schedulerCloneEvent(event)}:{})}]};
 ngbSchedulerExpandSeries([candidate],{start:canonical.slice(0,10),end:schedulerAddDays(canonical.slice(0,10),1),timeZone:series.timeZone});return candidate;
}

/** Editable fields of the replacement suffix; IDs and exceptions are managed by the split operation. */
export type NgbSchedulerSeriesChanges=Partial<Pick<NgbSchedulerSeries,'start'|'end'|'timeZone'|'event'|'rule'|'gap'|'fold'>>;
/** One atomic transaction: replace/remove original with before, then insert following for update. */
export type NgbSchedulerSeriesSplit={original:NgbSchedulerSeries;occurrence:NgbSchedulerOccurrence;before?:NgbSchedulerSeries;resetFollowingExceptions:boolean}&
 ({kind:'update';following:NgbSchedulerSeries}|{kind:'delete'});
/** Split by original civil identity. A null following ID deletes this and subsequent occurrences. */
export function ngbSchedulerSplitSeries(series:NgbSchedulerSeries,originalStart:string,followingId:string|null,changes:NgbSchedulerSeriesChanges={},resetFollowingExceptions=false):NgbSchedulerSeriesSplit {
 const clone=<T>(value:T):T=>JSON.parse(JSON.stringify(value)) as T;
 const original=clone(series),allDay=!!original.event.allDay;
 const stamp=localStamp(originalStart,allDay),canonical=allDay?originalStart:new Date(stamp).toISOString().slice(0,-1);
 const date=canonical.slice(0,10),range={start:date,end:schedulerAddDays(date,1),timeZone:original.timeZone};
 ngbSchedulerExpandSeries([original],range);
 const anchorStamp=localStamp(original.start,allDay),anchor=new Date(anchorStamp),suffix=allDay?'':anchor.toISOString().slice(10,-1);
 let prior=0,found=false,work=0;
 for(let day=original.start.slice(0,10);day<=date;day=schedulerAddDays(day,1)){
  if(++work>100000)throw new Error('Split work limit reached; use server-side splitting.');
  if(original.rule.until && day>original.rule.until || original.rule.count!==undefined && prior>=original.rule.count)break;
  if(!matches(day,anchor,original.rule))continue;
  if(day+suffix===canonical){found=true;break;}prior++;
 }
 if(!found)throw new Error('The split boundary must identify an original occurrence.');
 const earlier=(original.exceptions??[]).filter(ex=>ex.originalStart<canonical),later=(original.exceptions??[]).filter(ex=>ex.originalStart>=canonical);
 let before:NgbSchedulerSeries|undefined;
 if(prior){const rule={...original.rule,until:schedulerAddDays(date,-1)};delete rule.count;before={...clone(original),rule,exceptions:clone(earlier)};ngbSchedulerExpandSeries([before],range);}
 const base={original,occurrence:{seriesId:original.id,originalStart:canonical},...(before?{before}:{}),resetFollowingExceptions};
 if(followingId===null)return {...base,kind:'delete'};
 if(typeof followingId!=='string'||!followingId.trim()||followingId===original.id)throw new Error('The following series requires a new unique ID.');
 if(Object.keys(changes).some(key=>!['start','end','timeZone','event','rule','gap','fold'].includes(key)))throw new Error('Unsupported following-series change.');
 const duration=localStamp(original.end,allDay)-anchorStamp;
 const rule={...clone(original.rule),...(original.rule.count!==undefined?{count:original.rule.count-prior}:{})};
 const exceptions=resetFollowingExceptions?[]:clone(later).map(ex=>({...ex,...(ex.event?{event:{...ex.event,id:occurrenceId(followingId,ex.originalStart),recurrence:{seriesId:followingId,originalStart:ex.originalStart}}}:{})}));
 const following:NgbSchedulerSeries={...clone(original),id:followingId,start:canonical,end:new Date(stamp+duration).toISOString().slice(0,allDay?10:-1),rule,...clone(changes),exceptions};
 if(following.start.slice(0,10)<date)throw new Error('The following series cannot start before the split date.');
 ngbSchedulerExpandSeries([following],{start:following.start.slice(0,10),end:schedulerAddDays(following.start.slice(0,10),1),timeZone:following.timeZone});
 return {...base,kind:'update',following};
}
