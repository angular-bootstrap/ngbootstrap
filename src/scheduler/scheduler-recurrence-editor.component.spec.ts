import { TestBed } from '@angular/core/testing';
import { NgbSchedulerRecurrenceEditorComponent } from './scheduler-recurrence-editor.component';
describe('Recurrence editor',()=>{
 it('keeps invalid drafts local and emits detached valid rules only on Apply',async()=>{
  await TestBed.configureTestingModule({imports:[NgbSchedulerRecurrenceEditorComponent]}).compileComponents();
  const f=TestBed.createComponent(NgbSchedulerRecurrenceEditorComponent),c=f.componentInstance,rule={frequency:'weekly' as const,interval:1,weekdays:[1,3],count:4};
  f.componentRef.setInput('rule',rule);f.detectChanges();const done=jest.fn();c.ruleChange.subscribe(done);
  c.interval=0;c.apply();expect(done).not.toHaveBeenCalled();expect(c.error()).toContain('interval');
  c.interval=2;c.toggle(5,true);c.apply();expect(done).toHaveBeenCalledTimes(1);expect(done.mock.calls[0][0].weekdays).toEqual([1,3,5]);expect(rule.weekdays).toEqual([1,3]);
  f.detectChanges();expect(f.nativeElement.querySelector('[role=status]').textContent).toContain('2');expect(f.nativeElement.querySelector('legend').textContent).toContain('Repeat');f.destroy();
 });
});

it('localizes the rule summary and preserves a draft when only translations change', () => {
  const fixture = TestBed.createComponent(NgbSchedulerRecurrenceEditorComponent);
  fixture.componentRef.setInput('rule',{frequency:'daily',interval:1,count:3});
  fixture.detectChanges();
  fixture.componentInstance.interval = 2;
  fixture.componentRef.setInput('messages',{
    text: (label:string) => label === 'Apply rule' ? 'Appliquer' : undefined,
    recurrenceSummary: (rule:{interval:number}) => 'Intervalle ' + rule.interval,
  });
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('button').textContent).toContain('Appliquer');
  fixture.componentInstance.apply();
  expect(fixture.componentInstance.summary()).toBe('Intervalle 2');
});
