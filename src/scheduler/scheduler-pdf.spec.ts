import { ngbSchedulerExportPdf } from './scheduler-pdf';

describe('Scheduler agenda export', () => {
  it('wraps text, repeats page headings and excludes appointments on the exclusive end', () => {
    const text = jest.fn();
    const doc = {text, setFontSize:jest.fn(), splitTextToSize:(value:string) => value.match(/.{1,20}/gu) ?? [],
      addPage:jest.fn(), output:() => new Blob(['PDF'], {type:'application/pdf'})};
    const range = {start:'2026-12-02',end:'2026-12-03',view:'day' as const,timeZone:'UTC'};
    const appointments = Array.from({length:60},(_,i)=>({id:String(i),title:'Operations review 東京',
      start:'2026-12-01',end:'2026-12-03',allDay:true,resources:{desk:['FX']}}));
    const blob = ngbSchedulerExportPdf(doc,[...appointments,{id:'skip',title:'Outside',start:'2026-12-03',end:'2026-12-04',allDay:true}],range,
      [{key:'desk',label:'Trading desk',items:[{id:'FX',label:'London'}]}]);
    expect(blob.type).toBe('application/pdf');
    expect(doc.addPage).toHaveBeenCalled();
    expect(text.mock.calls.filter(([value])=>value==='Schedule')).toHaveLength(doc.addPage.mock.calls.length+1);
    expect(text.mock.calls.some(([value])=>value.includes('Outside'))).toBe(false);
    expect(text.mock.calls.some(([value])=>value==='Trading desk: London')).toBe(true);
    expect(text.mock.calls.every(([,x,y])=>x===15 && y<=279)).toBe(true);
  });
});
