import type { PlatformRecord, RecordKind } from '@/content/platform';
import type { ApiClient } from '@/lib/api/apiClient';
import { createProjectsApi, createTasksApi } from '@/lib/api/foresiteApi';
import { isDoneStatus, projectFromApi, projectToApi, taskFromApi, taskToApi, type ApiId } from '@/lib/api/serializers';

/** Only these modules are approved for the live FastAPI service. */
export const LIVE_KINDS: readonly RecordKind[] = ['Project', 'Task'];
export const isLiveKind = (kind: RecordKind) => LIVE_KINDS.includes(kind);

export function createLiveRecordService(client: ApiClient) {
  const projects = createProjectsApi(client);
  const tasks = createTasksApi(client);
  return {
    baseUrl: client.baseUrl,
    async load(): Promise<PlatformRecord[]> {
      const [projectRows, taskRows] = await Promise.all([projects.list(), tasks.list()]);
      const names = new Map(projectRows.map(project => [String(project.project_id), project.project_name]));
      return [...projectRows.map(projectFromApi), ...taskRows.map(task => taskFromApi(task, names))];
    },
    /** Creates or updates one record. `current` supplies project IDs for task links. */
    async save(record: PlatformRecord, current: PlatformRecord[]) {
      if (record.kind === 'Project') {
        const payload = projectToApi(record);
        if (record.remote) return projects.update(record.remote.id, payload);
        // POST /projects stores only the name, address, value and client; the remaining fields need an update.
        const made = await projects.create(payload);
        return projects.update(made.project_id, payload);
      }
      if (record.kind === 'Task') {
        const ids = new Map<string, ApiId>();
        for (const row of current) if (row.kind === 'Project' && row.remote) ids.set(row.title, row.remote.id);
        const payload = taskToApi(record, ids);
        // POST /tasks always starts a task as Pending, so a different status is sent as an update.
        const made = record.remote ? null : await tasks.create(payload);
        const id = record.remote?.id ?? made?.task_id;
        if (id === undefined) throw new Error('The Foresite server did not return the new task.');
        const finishing = isDoneStatus(payload.task_status) && !record.remote?.completedDate;
        if (!finishing) return made && (made.task_status ?? null) === (payload.task_status ?? null) ? made : tasks.update(id, payload);
        // Only POST /tasks/{id}/complete records the completion date; the update then restores the app's status wording.
        await tasks.complete(id);
        const { completed_date: _unset, ...rest } = payload;
        return tasks.update(id, rest);
      }
      throw new Error(`${record.kind} records are not connected to the Foresite server yet.`);
    },
    async remove(record: PlatformRecord) {
      if (!record.remote) return;
      if (record.kind === 'Project') await projects.remove(record.remote.id);
      else if (record.kind === 'Task') await tasks.remove(record.remote.id);
    },
  };
}
export type LiveRecordService = ReturnType<typeof createLiveRecordService>;
