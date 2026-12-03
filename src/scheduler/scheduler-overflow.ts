import { SchedulerPlacement } from './scheduler-layout';
/** Keep truthful duration geometry; expose small/dense events in full-size list actions. */
export function schedulerOverflow(items: readonly SchedulerPlacement[], density: number, columns: number) {
  const shown: SchedulerPlacement[] = [], hidden: SchedulerPlacement[] = [];
  for (const item of items) {
    if (item.height * density < 24 || item.column >= columns || shown.length >= 100) hidden.push(item);
    else shown.push({...item,columns:Math.min(item.columns,columns)});
  }
  return {shown,hidden};
}
