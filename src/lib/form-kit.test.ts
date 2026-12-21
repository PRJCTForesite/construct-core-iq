import { describe, expect, it } from 'vitest';
import { makeRecord } from '@/content/platform';
import { chipDate, chipFor, documentCard, emailIssue, formatAuDate, formatMoneyInput, guessDocumentCategory, initialsOf, parseMoneyInput, recordIssues, titleFromFileName } from './form-kit';

describe('create forms: dates', () => {
  const today = new Date(2026, 9, 14);
  it('shows dates the Australian way', () => { expect(formatAuDate('2026-10-14')).toBe('14 Oct 2026'); expect(formatAuDate('')).toBe(''); });
  it('quick chips count from today and "No date" clears the value', () => {
    expect(chipDate('Today', today)).toBe('2026-10-14');
    expect(chipDate('Tomorrow', today)).toBe('2026-10-15');
    expect(chipDate('Next week', today)).toBe('2026-10-21');
    expect(chipDate('In 2 weeks', today)).toBe('2026-10-28');
    expect(chipDate('No date', today)).toBe('');
  });
  it('lights up the chip that matches the chosen day', () => { expect(chipFor('2026-10-15', today)).toBe('Tomorrow'); expect(chipFor('2026-12-01', today)).toBeNull(); });
});

describe('create forms: amounts', () => {
  it('never shows a bare 0 and adds thousands separators', () => { expect(formatMoneyInput(0)).toBe(''); expect(formatMoneyInput(1250000)).toBe('1,250,000'); });
  it('reads what people type', () => {
    expect(parseMoneyInput('$1,250')).toBe(1250); expect(parseMoneyInput('5k')).toBe(5000); expect(parseMoneyInput('1.2m')).toBe(1200000);
    expect(parseMoneyInput('abc')).toBe(0); expect(parseMoneyInput('-4')).toBe(0);
  });
});

describe('create forms: the minimum a person must fill in', () => {
  it('asks only for a name on a new project, in plain English', () => {
    expect(recordIssues(makeRecord('Project', ''))).toEqual({ title: 'Give the project a name.' });
    expect(recordIssues(makeRecord('Project', 'Smith Residence'))).toEqual({});
  });
  it('flags a finish date before the start date', () => {
    expect(recordIssues(makeRecord('Project', 'A', { startDate: '2026-10-14', date: '2026-10-01' })).date).toBe('The target finish is before the start date.');
  });
  it('database mode: a task needs one of the real projects, said next to the field', () => {
    const task = makeRecord('Task', 'Pour slab', { project: 'Sample project' });
    expect(recordIssues(task, { requireProject: true, projects: ['Real job'] }).project).toBe('Choose which project this task belongs to.');
    expect(recordIssues(task, { requireProject: true, projects: [] }).project).toBe('Add a project first, then create its tasks.');
    expect(recordIssues({ ...task, project: 'Real job' }, { requireProject: true, projects: ['Real job'] })).toEqual({});
  });
  it('checks an email only when one is given', () => {
    expect(recordIssues(makeRecord('Client', 'Ann', { email: '' }))).toEqual({});
    expect(recordIssues(makeRecord('Client', 'Ann', { email: 'ann@' })).email).toBeDefined();
    expect(emailIssue('')).toBe('Enter their email address.'); expect(emailIssue('sam@builder.com.au')).toBeNull();
  });
});

describe('create forms: small helpers', () => {
  it('makes initials for the people list', () => { expect(initialsOf('James Hartley')).toBe('JH'); expect(initialsOf('Sparky')).toBe('S'); });
  it('guesses a document type from the file so nothing needs typing', () => {
    expect(guessDocumentCategory('site.jpg', 'image/jpeg')).toBe('Photos'); expect(guessDocumentCategory('Ground floor plan.pdf')).toBe('Drawings');
    expect(documentCard('Drawings')).toBe('Drawing'); expect(documentCard('Programs')).toBe('Other');
    expect(titleFromFileName('ground_floor-plan.pdf')).toBe('ground floor plan');
  });
});
