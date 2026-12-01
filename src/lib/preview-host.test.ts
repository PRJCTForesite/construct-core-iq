import { describe, expect, it } from 'vitest';
import { isPreviewHost } from './preview-host';

describe('isPreviewHost', () => {
  it('allows Lovable previews and local dev', () => {
    for (const h of ['localhost', 'id-preview--702ce9cb-91e2-42fe-9679-70f0f4eab072.lovable.app', 'id-preview-6--702ce9cb-91e2-42fe-9679-70f0f4eab072.lovable.app'])
      expect(isPreviewHost(h)).toBe(true);
  });
  it('keeps the published site and custom domains public', () => {
    for (const h of ['construct-core-iq.lovable.app', 'foresiteos.com.au', 'www.foresiteos.com.au', 'evil-preview--x.example.com'])
      expect(isPreviewHost(h)).toBe(false);
  });
});
