import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { RecoveryCodes } from './SignInSteps';

describe('save your recovery codes', () => {
  const html = renderToStaticMarkup(<RecoveryCodes codes={['abcde-fghjk', 'lmnop-qrstu']} onContinue={() => {}} />);
  it('lists the codes with Copy all and Download .txt', () => {
    expect(html).toContain('abcde-fghjk'); expect(html).toContain('lmnop-qrstu'); expect(html).toContain('Copy all'); expect(html).toContain('Download .txt');
  });
  it('keeps Continue disabled until "I\'ve saved these codes" is ticked', () => {
    expect(html).toContain('I&#x27;ve saved these codes');
    expect(html).toMatch(/aria-checked="false"/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Continue<\/button>/);
  });
});
