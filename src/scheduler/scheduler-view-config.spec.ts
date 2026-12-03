import { schedulerConfiguredViews, schedulerViewSettings } from './scheduler-view-config';
const global = {startHour:8,endHour:18,slotMinutes:60,pixelsPerMinute:1.5,showAllDay:true,showCurrentTime:true,weekStartsOn:1,multiDayCount:3,workDays:[1,2,3,4,5]};
describe('Scheduler view configuration', () => {
  it('preserves ordering and resolves explicit false while undefined inherits', () => {
    expect(schedulerConfiguredViews(['agenda',{type:'day',label:'Appointments'}]).map(v=>v.type)).toEqual(['agenda','day']);
    expect(schedulerViewSettings(global,{showAllDay:false,showCurrentTime:undefined,startTime:'09:15'})).toMatchObject({showAllDay:false,showCurrentTime:true,startTime:'09:15'});
    expect(global.showAllDay).toBe(true);
  });
  it('allows an empty hidden-day override and validates scroll targets', () => {
    expect(schedulerViewSettings({...global,hiddenDays:[0,6]},{hiddenDays:[]}).hiddenDays).toEqual([]);
    expect(()=>schedulerViewSettings(global,{hiddenDays:[0,1,2,3,4,5,6]})).toThrow();
    expect(()=>schedulerViewSettings(global,{scrollTime:'24:00'})).toThrow();
    expect(()=>schedulerConfiguredViews([{type:'day',options:{hiddenDays:[0]}}])).toThrow();
    expect(()=>schedulerConfiguredViews([{type:'agenda',options:{scrollTime:'10:00'}}])).toThrow();
  });
  it('validates business ranges and allows independent highlighting in Agenda', () => {
    expect(()=>schedulerConfiguredViews([{type:'agenda',options:{highlightOngoingEvents:true}}])).not.toThrow();
    expect(()=>schedulerConfiguredViews([{type:'agenda',options:{showBusinessHours:true}}])).toThrow();
    expect(schedulerViewSettings(global,{businessDays:[],highlightOngoingEvents:false}).businessDays).toEqual([]);
    expect(()=>schedulerViewSettings(global,{businessStartTime:'18:00',businessEndTime:'09:00'})).toThrow();
    expect(()=>schedulerViewSettings(global,{businessDays:[1,1]})).toThrow();
  });
  it('rejects duplicates, empty labels and unsupported view overrides', () => {
    expect(()=>schedulerConfiguredViews([])).toThrow();
    expect(()=>schedulerConfiguredViews(['day','day'])).toThrow();
    expect(()=>schedulerConfiguredViews([{type:'day',label:' '}])).toThrow();
    expect(()=>schedulerConfiguredViews([{type:'agenda',options:{showAllDay:false}}])).toThrow('not supported');
    expect(()=>schedulerConfiguredViews([{type:'day',options:{workDays:[1]}}])).toThrow('not supported');
  });
  it('does not silently inherit invalid empty workDays or invalid subdivisions', () => {
    expect(()=>schedulerViewSettings(global,{workDays:[]})).toThrow();
    expect(()=>schedulerViewSettings(global,{slotDuration:30,slotDivisions:4})).toThrow();
  });
});
