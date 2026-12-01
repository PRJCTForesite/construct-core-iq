import { describe, expect, it } from 'vitest';
import { fitScale } from '@/components/app/FitToWidget';
describe('fitScale', () => {
  it('leaves content that fits alone', () => expect(fitScale(200, 200)).toBe(1));
  it('shrinks content up to 30% taller', () => expect(fitScale(260, 200)).toBeCloseTo(200 / 260));
  it('scrolls content more than 30% taller', () => expect(fitScale(261, 200)).toBe(1));
});
