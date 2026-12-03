import { schedulerAddDays, schedulerCivilDate, schedulerDate, schedulerEventOnDate, schedulerRange, schedulerValidateEvents } from './scheduler-date';

describe('Scheduler civil date contracts', () => {
  it('handles leap days and year boundaries without local timezone arithmetic', () => {
    expect(schedulerAddDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(schedulerAddDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(() => schedulerDate('2026-02-29')).toThrow();
    expect(() => schedulerDate('12/01/2026')).toThrow();
  });
  it('returns exclusive ranges and configurable week boundaries', () => {
    expect(schedulerRange('2026-12-02', 'week', 'America/Chicago', 1)).toEqual({ start: '2026-11-30', end: '2026-12-07', timeZone: 'America/Chicago', view: 'week' });
    expect(schedulerRange('2026-12-02', 'day', 'UTC', 0).end).toBe('2026-12-03');
    expect(() => schedulerRange('2026-12-02', 'week', 'invalid-zone', 1)).toThrow();
    expect(() => schedulerRange('2026-12-02', 'week', 'UTC', 7)).toThrow();
  });
  it('bounds Multi-Week ranges and keeps civil boundaries through daylight saving', () => {
    expect(schedulerRange('2026-03-07','multi-week','America/Chicago',1)).toMatchObject({start:'2026-03-02',end:'2026-03-23'});
    for (const count of [0,1.5,7]) expect(() => schedulerRange('2026-12-31','multi-week','UTC',1,3,count)).toThrow('multiWeekCount');
  });
  it('projects both sides of a DST fold into the same civil date', () => {
    for (const instant of ['2026-11-01T06:30:00Z', '2026-11-01T07:30:00Z']) {
      expect(schedulerCivilDate(new Date(instant), 'America/Chicago')).toBe('2026-11-01');
    }
    expect(schedulerCivilDate(new Date('2026-03-08T08:30:00Z'), 'America/Chicago')).toBe('2026-03-08');
  });
  it('clips midnight ends and all-day events exclusively', () => {
    const event = { id: '1', title: 'Work', start: '2026-12-01T22:00:00Z', end: '2026-12-02T00:00:00Z' };
    expect(schedulerEventOnDate(event, '2026-12-01', 'UTC')).toBe(true);
    expect(schedulerEventOnDate(event, '2026-12-02', 'UTC')).toBe(false);
    const allDay = { ...event, start: '2026-12-01', end: '2026-12-03', allDay: true };
    expect(schedulerEventOnDate(allDay, '2026-12-02', 'UTC')).toBe(true);
    expect(schedulerEventOnDate(allDay, '2026-12-03', 'UTC')).toBe(false);
  });
  it('rejects invalid identity, ambiguous timestamps and nonpositive durations atomically', () => {
    const event = { id: '1', title: 'Work', start: '2026-12-01T09:00:00Z', end: '2026-12-01T10:00:00Z' };
    expect(() => schedulerValidateEvents([event, event])).toThrow();
    expect(() => schedulerValidateEvents([{ ...event, start: '2026-12-01T09:00:00' }])).toThrow();
    expect(() => schedulerValidateEvents([{ ...event, end: event.start }])).toThrow();
    expect(() => schedulerValidateEvents([{ ...event, start: '2026-02-30T09:00:00Z' }])).toThrow();
    expect(() => schedulerValidateEvents([event])).not.toThrow();
  });
});
