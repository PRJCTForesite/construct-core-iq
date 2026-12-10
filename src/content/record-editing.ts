import type { PlatformRecord } from './platform';
import type { DirectoryUser } from './permissions';
export function prepareRecordForSave(record: PlatformRecord): PlatformRecord {
  if (record.kind === 'Project') return { ...record, title: record.title.trim(), project: record.title.trim() };
  if (record.kind === 'Event') {
    const legacyTime = /^\d{1,2}:\d{2}$/.test(record.notes) ? record.notes.padStart(5, '0') : '';
    return { ...record, time: (record.time || legacyTime).padStart(5, '0'), notes: legacyTime && record.notes.padStart(5, '0') === legacyTime ? '' : record.notes };
  }
  return record;
}
export function availableEmployees(users: DirectoryUser[], query = '') {
  const term = query.trim().toLowerCase();
  return users.filter(user => !['Client', 'Guest', 'Trade', 'Trade Contractor'].includes(user.role) && ['Online', 'Active'].includes(user.status) && `${user.name} ${user.role} ${user.organisation}`.toLowerCase().includes(term));
}
