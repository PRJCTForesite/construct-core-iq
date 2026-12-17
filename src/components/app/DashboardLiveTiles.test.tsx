import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LiveTile } from './DashboardLiveTiles';

const overview = { status: 'ready' as const, data: { as_of: '2026-12-17', widgets: { health: { available: false, reason: 'The business health score is not built yet.' } } } };

describe('live dashboard widgets', () => {
  it('renders a not-available widget as "Coming soon" with the reason and no sample figures', () => {
    for (const size of ['small', 'medium', 'large'] as const) {
      const html = renderToStaticMarkup(<LiveTile id="health" title="Business Health Score" size={size} overview={overview} onRetry={() => {}} />);
      expect(html).toContain('Business Health Score');
      expect(html).toContain('Coming soon');
      expect(html).toContain('The business health score is not built yet.');
      expect(html).not.toContain('out of 100');
    }
  });
  it('shows the load failure message with a retry button instead of figures', () => {
    const html = renderToStaticMarkup(<LiveTile id="alerts" title="Critical Alerts" size="medium" overview={{ status: 'error' }} onRetry={() => {}} />);
    expect(html).toContain('Could not load your dashboard figures. Try again.');
    expect(html).toContain('Retry');
  });
});
