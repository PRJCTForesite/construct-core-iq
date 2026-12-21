import { describe, expect, it } from 'vitest';
import { INITIAL_RECORDS, type PlatformRecord } from '@/content/platform';
import { matchesDefect, taskSections, completeForDisplay, completedDay, contactHref } from './screen-rules';
const base = INITIAL_RECORDS.find(r=>r.kind==='Defect')!;
const defect = (fields: Partial<PlatformRecord>) => ({...base,...fields});
describe('defect summary rules',()=>{
 it('7+ days includes exactly seven overdue days, not six or closed defects',()=>{
  expect(matchesDefect(defect({date:'2026-10-07'}),'Overdue 7+ days','2026-10-14')).toBe(true);
  expect(matchesDefect(defect({date:'2026-10-08'}),'Overdue 7+ days','2026-10-14')).toBe(false);
  expect(matchesDefect(defect({date:'2026-10-01',status:'Closed'}),'Overdue 7+ days','2026-10-14')).toBe(false);
 });
 it('14+ days uses due date, includes fourteen and excludes undated defects',()=>{
  expect(matchesDefect(defect({date:'2026-09-30'}),'Overdue 14+ days','2026-10-14')).toBe(true);
  expect(matchesDefect(defect({date:'2026-10-01'}),'Overdue 14+ days','2026-10-14')).toBe(false);
  expect(matchesDefect(defect({date:''}),'Overdue 14+ days','2026-10-14')).toBe(false);
 });
 it('Critical is the severity on nonclosed defects',()=>{
  expect(matchesDefect(defect({category:'Critical'}),'Critical','2026-10-14')).toBe(true);
  expect(matchesDefect(defect({category:'Major'}),'Critical','2026-10-14')).toBe(false);
 });
 it('Awaiting sign-off includes rectified and inspection/review states but not in progress',()=>{
  for(const status of ['Rectified','Awaiting Approval','Awaiting Inspection','Awaiting Client Review']) expect(matchesDefect(defect({status}),'Awaiting sign-off','2026-10-14')).toBe(true);
  expect(matchesDefect(defect({status:'In Progress'}),'Awaiting sign-off','2026-10-14')).toBe(false);
 });
});
it('completed tasks move out of main list with their completion date',()=>{
 const task=INITIAL_RECORDS.find(r=>r.kind==='Task')!;
 const done=completeForDisplay(task,'2026-10-14',false);
 expect(taskSections([done,task]).open).toEqual([task]);
 expect(taskSections([done,task]).completed).toEqual([done]);
 expect(completedDay(done)).toBe('2026-10-14');
 expect(completedDay({...done,remote:{source:'foresite-api',id:1,completedDate:'2026-12-21T01:00:00'}})).toBe('2026-12-21');
});
it('contact buttons create native phone, text and email links',()=>{
 expect(contactHref('tel','0437 722 552')).toBe('tel:0437722552');
 expect(contactHref('sms','+61 437 722 552')).toBe('sms:+61437722552');
 expect(contactHref('mailto','sam@example.com')).toBe('mailto:sam@example.com');
});
