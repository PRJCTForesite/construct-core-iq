import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import type { ReactNode } from 'react';
import { INITIAL_RECORDS } from '@/content/platform';
import { usePlatform } from '@/components/platform/PlatformProvider';
import { DashboardDemo } from './DashboardDemo';
import { WhyForesite } from './WhyForesite';
import { WebsitePreviewProvider } from './WebsitePreviewProvider';

// Navigation is outside this server-render regression; preserve the tile children.
vi.mock('@tanstack/react-router', async importOriginal => ({
  ...await importOriginal<typeof import('@tanstack/react-router')>(),
  Link: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
}));

describe('public website sample context', () => {
  it('server-renders the dashboard and every problem/solution snippet without a workspace session', () => {
    expect(() => renderToString(<WebsitePreviewProvider><DashboardDemo /><WhyForesite /></WebsitePreviewProvider>)).not.toThrow();
  });

  it('keeps sample records isolated and does not connect or mutate them', () => {
    function CheckIsolation() {
      const store = usePlatform();
      expect(store.records).toBe(INITIAL_RECORDS);
      expect(store.liveData.baseUrl).toBeNull();
      expect(store.liveData.status).toBe('off');
      expect(store.can('Tasks', 'Edit')).toBe(false);
      const before = JSON.stringify(INITIAL_RECORDS);
      store.connectLiveData();
      store.refreshLiveData();
      store.remove(INITIAL_RECORDS[0]!.id);
      store.save({ ...INITIAL_RECORDS[0]!, title: 'Must not be saved' });
      store.loadSamples([]);
      expect(JSON.stringify(store.records)).toBe(before);
      return null;
    }
    renderToString(<WebsitePreviewProvider><CheckIsolation /></WebsitePreviewProvider>);
  });
});