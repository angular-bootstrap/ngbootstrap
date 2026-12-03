import { schedulerCustomEvents } from './scheduler-custom-view';
import { schedulerDate, schedulerValidateEvents } from './scheduler-date';
import { NgbSchedulerEvent, NgbSchedulerRange, NgbSchedulerResource } from './scheduler.types';

/** A fresh portrait A4 jsPDF-compatible document configured in millimetres. */
export interface NgbSchedulerPdfDocument {
  setFontSize(size: number): unknown;
  splitTextToSize(text: string, width: number): string[];
  text(text: string, x: number, y: number): unknown;
  addPage(): unknown;
  output(type: 'blob'): Blob;
}

/** Render loaded appointments intersecting the exclusive civil range into a paginated agenda. */
export function ngbSchedulerExportPdf(doc: NgbSchedulerPdfDocument, events: readonly NgbSchedulerEvent[],
  range: NgbSchedulerRange, resources: readonly NgbSchedulerResource[] = [], locale = 'en-US'): Blob {
  schedulerValidateEvents(events);
  schedulerDate(range.start);
  schedulerDate(range.end);
  if (range.end <= range.start) throw new Error('Choose a nonempty export range.');
  const format = new Intl.DateTimeFormat(locale, { year:'numeric', month:'short', day:'numeric', hour:'numeric', minute:'2-digit', timeZone:range.timeZone });
  const visible = schedulerCustomEvents(events, range).sort((a,b) => {
    const start = (event: NgbSchedulerEvent) => Date.parse(event.start);
    return start(a) - start(b) || a.id.localeCompare(b.id);
  });
  let y = 18;
  const header = () => {
    doc.setFontSize(14);
    doc.text('Schedule', 15, 16);
    doc.setFontSize(10);
    doc.text(range.start + ' / ' + range.end + ' (' + range.timeZone + ')', 15, 23);
    y = 33;
  };
  const write = (text: string) => {
    for (const line of doc.splitTextToSize(text, 180)) {
      if (y > 279) { doc.addPage(); header(); }
      doc.text(line, 15, y);
      y += 5;
    }
  };
  header();
  for (const event of visible) {
    const period = event.allDay ? event.start + ' / ' + event.end + ' (exclusive end)' :
      format.format(new Date(event.start)) + ' – ' + format.format(new Date(event.end));
    write(event.title);
    write(period);
    for (const [key, ids] of Object.entries(event.resources ?? {})) {
      const resource = resources.find(item => item.key === key);
      write((resource?.label ?? key) + ': ' + ids.map(id => resource?.items.find(item => item.id === id)?.label ?? id).join(', '));
    }
    y += 3;
  }
  if (!visible.length) write('No appointments in this period.');
  return doc.output('blob');
}
