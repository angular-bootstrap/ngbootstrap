import { NgbSchedulerEvent, NgbSchedulerGrouping, NgbSchedulerResource } from './scheduler.types';
export interface SchedulerResourceLane {
  key: string;
  label: string;
  labels: readonly {dimension:string;label:string;color?:string}[];
  assignments: Readonly<Record<string,string|null>>;
  events: readonly NgbSchedulerEvent[];
}
/** Normalize without mutating events. Unknown values share an explicit fallback lane. */
export function schedulerResourceLanes(resources: readonly NgbSchedulerResource[], grouping: NgbSchedulerGrouping | undefined, events: readonly NgbSchedulerEvent[]): SchedulerResourceLane[] {
  const definitions=new Map<string,NgbSchedulerResource>();
  for(const resource of resources) {
    if(!resource.key?.trim() || !resource.label?.trim() || definitions.has(resource.key)) throw new Error('Resource keys must be nonempty and unique; labels are required.');
    const ids=new Set<string>();
    for(const item of resource.items) {
      if(!item.id?.trim() || !item.label?.trim() || ids.has(item.id)) throw new Error('Resource item keys must be nonempty and unique; labels are required.');
      if(item.color && !/^#[\da-f]{6}$/i.test(item.color)) throw new Error('Resource colors must use six-digit hex values.');
      ids.add(item.id);
    }
    definitions.set(resource.key,resource);
  }
  for(const event of events) for(const values of Object.values(event.resources ?? {})) {
    if(!Array.isArray(values) || values.some(value=>typeof value !== 'string' || !value.trim())) throw new Error('Event resource assignments must be arrays of nonempty keys.');
  }
  if(!grouping) return [];
  if(!['horizontal','vertical'].includes(grouping.orientation) || !grouping.resources.length || new Set(grouping.resources).size !== grouping.resources.length) throw new Error('Grouping requires unique resource dimensions and a valid orientation.');
  let lanes:SchedulerResourceLane[]=[{key:'',label:'',labels:[],assignments:{},events}];
  for(const key of grouping.resources) {
    const resource=definitions.get(key);if(!resource) throw new Error(`Unknown grouping resource: ${key}.`);
    const known=new Set(resource.items.map(item=>item.id));
    const fallback=events.some(event=>!event.resources?.[key]?.length || event.resources[key].some(id=>!known.has(id)));
    const items:Array<{id:string|null;label:string;color?:string}>=[...resource.items,...(fallback ? [{id:null,label:'Unassigned / unknown'}] : [])];
    if(lanes.length*items.length>100) throw new Error('Resource grouping supports at most 100 lane combinations. Filter resources before grouping.');
    lanes=lanes.reduce<SchedulerResourceLane[]>((result,lane)=>result.concat(items.map(item=>({key:JSON.stringify([...Object.entries(lane.assignments),[key,item.id]]),label:[lane.label,resource.label + ": " + item.label].filter(Boolean).join(" / "),labels:[...lane.labels,{dimension:resource.label,label:item.label,color:item.color}],assignments:{...lane.assignments,[key]:item.id},events:lane.events.filter(event=>item.id===null ? !event.resources?.[key]?.length || event.resources[key].some(id=>!known.has(id)) : event.resources?.[key]?.includes(item.id))}))),[]);
  }
  return lanes;
}
