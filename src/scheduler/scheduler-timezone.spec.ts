import { ngbSchedulerInstant, ngbSchedulerLocalTime, ngbSchedulerResolveTime } from './scheduler-timezone';
describe('Scheduler civil-time resolution',()=>{
 it('round-trips fractional offsets and milliseconds independently of host zone',()=>{
  const instant=ngbSchedulerInstant('2026-12-02T09:15:30.123','Asia/Kathmandu');
  expect(instant).toBe('2026-12-02T03:30:30.123Z');expect(ngbSchedulerLocalTime(instant,'Asia/Kathmandu')).toBe('2026-12-02T09:15:30.123');
 });
 it('rejects a spring gap rather than moving the appointment',()=>{
  expect(ngbSchedulerResolveTime('2026-03-08T02:30','America/Chicago')).toEqual({kind:'gap',instants:[]});
  expect(()=>ngbSchedulerInstant('2026-03-08T02:30','America/Chicago','later')).toThrow('does not exist');
 });
 it('requires a choice for a repeated hour',()=>{
  expect(ngbSchedulerResolveTime('2026-11-01T01:30','America/Chicago').instants).toEqual(['2026-11-01T06:30:00.000Z','2026-11-01T07:30:00.000Z']);
  expect(()=>ngbSchedulerInstant('2026-11-01T01:30','America/Chicago')).toThrow('twice');
  expect(ngbSchedulerInstant('2026-11-01T01:30','America/Chicago','later')).toContain('07:30');
 });
 it('handles half-hour transitions and a skipped civil date',()=>{
  const fold=ngbSchedulerResolveTime('2026-04-05T01:45','Australia/Lord_Howe');expect(fold.kind).toBe('fold');expect(Date.parse(fold.instants[1])-Date.parse(fold.instants[0])).toBe(1800000);
  expect(ngbSchedulerResolveTime('2011-12-30T12:00','Pacific/Apia').kind).toBe('gap');
 });
 it.each(['2026-02-30T10:00','2026-12-02T24:00','1999-12-01T10:00','2026-12-02T10:00Z'])('rejects invalid/out-of-scope fields %s',local=>expect(()=>ngbSchedulerInstant(local,'UTC')).toThrow());
 it('rejects invalid zones and resolves UTC deterministically',()=>{
  expect(()=>ngbSchedulerInstant('2026-12-02T09:00','Invalid/Zone')).toThrow('timezone');
  expect(ngbSchedulerInstant('2026-12-02T09:00','UTC')).toBe('2026-12-02T09:00:00.000Z');
 });
});
