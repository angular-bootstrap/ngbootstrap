import { schedulerEdgeScroll } from './scheduler-scroll';
describe('Scheduler edge scrolling',()=>{
  it('bounds speed and stops outside the viewport or away from edges',()=>{
    expect(schedulerEdgeScroll(5,0,200)).toBe(-16);
    expect(schedulerEdgeScroll(190,0,200)).toBe(16);
    expect(schedulerEdgeScroll(100,0,200)).toBe(0);
    expect(schedulerEdgeScroll(201,0,200)).toBe(0);
    expect(schedulerEdgeScroll(-1,0,200)).toBe(0);
  });
});
