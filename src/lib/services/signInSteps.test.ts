import { describe, expect, it } from 'vitest';
import { ApiError, createApiClient } from '@/lib/api/apiClient';
import { afterSignIn, liveBeginSignIn, liveFinishSignIn, liveRegister, type LiveSession } from './liveAuth';
import { codeError, createStepsApi, groupSecret, mergeStep, newPasswordIssue, SIGN_IN_EXPIRED, stepScreen, withoutRecoveryCodes } from './signInSteps';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const apiError = (status: number, detail: unknown) => new ApiError(typeof detail === 'string' ? detail : 'x', status, detail);

describe('sign-in step router', () => {
  it('sends each next_step to its own screen', () => {
    expect(stepScreen({ next_step: 'verify_email', pending_token: 'p' })).toBe('verify_email');
    expect(stepScreen({ next_step: 'mfa', pending_token: 'p', mfa_method: 'totp', methods: ['totp', 'recovery'] })).toBe('mfa');
    expect(stepScreen({ next_step: 'verify_phone', pending_token: 'p' })).toBe('verify_phone');
    expect(stepScreen({ next_step: 'choose_mfa', pending_token: 'p' })).toBe('choose_mfa');
    expect(stepScreen({ next_step: 'confirm_totp', pending_token: 'p', secret: 'ABCD', otpauth_uri: 'otpauth://totp/x' })).toBe('confirm_totp');
    expect(stepScreen({ next_step: 'done', access_token: 'jwt' })).toBe('done');
  });
  it('shows new recovery codes before moving on, then continues to the reply\'s step', () => {
    const reply = { next_step: 'done', access_token: 'jwt', recovery_codes: ['abcde-fghjk'] };
    expect(stepScreen(reply)).toBe('recovery_codes');
    expect(stepScreen(withoutRecoveryCodes(reply))).toBe('done');
  });
  it('restarts on an unknown step or a "done" without an access token', () => {
    expect(stepScreen({ next_step: 'something_new', pending_token: 'p' })).toBe('restart');
    expect(stepScreen({ next_step: 'done' })).toBe('restart');
    expect(stepScreen(null)).toBe('restart');
  });
  it('always keeps the newest pending token, and a "code sent" reply only adds where it went', () => {
    const first = { next_step: 'verify_email', pending_token: 'one', sent_to: 'l•••@outlook.com' };
    expect(mergeStep(first, { success: true, next_step: 'verify_phone', pending_token: 'two' }).pending_token).toBe('two');
    expect(mergeStep(first, { success: true, sent_to: 'm•••@outlook.com' })).toMatchObject({ next_step: 'verify_email', pending_token: 'one', sent_to: 'm•••@outlook.com' });
  });
  it('after "done": no company goes to Create your company, one company goes to the dashboard', () => {
    const session = (me: object): LiveSession => ({ token: 't', at: 0, me: { user_id: 1, email: 'a@b.com', ...me } });
    expect(afterSignIn(session({ memberships: [] }))).toBe('create-company');
    expect(afterSignIn(session({ memberships: [{ organisation_id: 2, role: 'Owner' }] }))).toBe('dashboard');
    expect(afterSignIn(session({ memberships: [{ organisation_id: 2 }, { organisation_id: 3 }] }))).toBe('choose-organisation');
  });
});

describe('code input errors', () => {
  it('400 code_incorrect: "That code isn\'t right." and the box is cleared', () => {
    expect(codeError(apiError(400, { code: 'code_incorrect', message: 'no' }))).toMatchObject({ message: "That code isn't right.", clear: true, restart: false });
  });
  it('400 code_expired: "That code has expired." with Resend', () => {
    expect(codeError(apiError(400, { code: 'code_expired' }))).toMatchObject({ message: 'That code has expired.', resend: true });
  });
  it('429 code_recently_sent: the server message and a countdown for retry_after_seconds', () => {
    expect(codeError(apiError(429, { code: 'code_recently_sent', message: 'Please wait 42 seconds.', retry_after_seconds: 42 }))).toMatchObject({ message: 'Please wait 42 seconds.', wait: 42, locked: false });
  });
  it('429 too_many_codes and too_many_attempts: the server message and no more submitting', () => {
    for (const code of ['too_many_codes', 'too_many_attempts']) expect(codeError(apiError(429, { code, message: 'Too many tries. Try again in an hour.' }))).toMatchObject({ message: 'Too many tries. Try again in an hour.', locked: true });
  });
  it('403 step_out_of_order and 401 sign_in_expired restart from sign-in', () => {
    expect(codeError(apiError(403, { code: 'step_out_of_order' })).restart).toBe(true);
    expect(codeError(apiError(401, { code: 'sign_in_expired', message: 'Your sign-in has expired. Please sign in again.' }))).toMatchObject({ restart: true, message: SIGN_IN_EXPIRED });
  });
  it('502 and 503: "We couldn\'t send the code just now. Try again shortly."', () => {
    for (const status of [502, 503]) expect(codeError(apiError(status, 'Bad gateway')).message).toBe("We couldn't send the code just now. Try again shortly.");
  });
  it('shows readable text for a 422 or a wrong password, and never "[object Object]"', () => {
    expect(codeError(apiError(422, 'Enter an Australian mobile number (04xx xxx xxx)')).message).toBe('Enter an Australian mobile number (04xx xxx xxx)');
    expect(codeError(apiError(403, "Your password isn't right")).message).toBe("Your password isn't right");
    for (const detail of [{ code: 'mystery' }, { nested: { a: 1 } }, [{ msg: 'bad', loc: ['body', 'code'] }]]) expect(codeError(new ApiError('The Foresite server returned an error (400).', 400, detail)).message).not.toContain('[object');
  });
});

describe('pending token', () => {
  it('is only ever sent in the request body, never as a Bearer token', async () => {
    const seen: { url: string; auth: string | null; body: Record<string, unknown> }[] = [];
    const fetch = (async (url: RequestInfo | URL, init?: RequestInit) => { seen.push({ url: String(url), auth: new Headers(init?.headers).get('Authorization'), body: JSON.parse(String(init?.body)) }); return json({ success: true, next_step: 'done', access_token: 'jwt' }); }) as typeof globalThis.fetch;
    const api = createStepsApi({ baseUrl: 'https://api.test', fetch });
    await api.verifyEmail('pending-1', '123456'); await api.resendEmail('pending-1'); await api.verifyMfa('pending-1', 'totp', '123456'); await api.sendMfa('pending-1', 'sms');
    await api.sendPhoneCode('pending-1', '0412 345 678'); await api.verifyPhone('pending-1', '123456'); await api.chooseMfa('pending-1', 'totp'); await api.confirmTotp('pending-1', '123456');
    expect(seen.map(call => call.url.replace('https://api.test', ''))).toEqual(['/auth/email/verify', '/auth/email/send-code', '/auth/mfa/verify', '/auth/mfa/send', '/auth/phone/send-code', '/auth/phone/verify', '/auth/mfa/choose', '/auth/mfa/totp/confirm']);
    for (const call of seen) { expect(call.auth).toBeNull(); expect(call.body['pending_token']).toBe('pending-1'); }
    expect(seen[4]?.body).toEqual({ pending_token: 'pending-1', phone: '0412 345 678' });
  });
  it('login and register answer a step without storing a session; only the access token is used for /auth/me', async () => {
    const auth: (string | null)[] = [];
    const replies = [json({ success: true, next_step: 'mfa', pending_token: 'pending-9', mfa_method: 'totp', methods: ['totp'] }), json({ success: true, next_step: 'verify_email', pending_token: 'pending-8', user_id: 4 }), json({ user_id: 4, email: 'a@b.com', memberships: [] })];
    const fetch = (async (_url: RequestInfo | URL, init?: RequestInit) => { auth.push(new Headers(init?.headers).get('Authorization')); return replies.shift() ?? json({}); }) as typeof globalThis.fetch;
    const open = createApiClient({ baseUrl: 'https://api.test', fetch });
    expect((await liveBeginSignIn('a@b.com', 'pw', open)).pending_token).toBe('pending-9');
    expect((await liveRegister({ email: 'a@b.com', password: 'password1' }, open)).next_step).toBe('verify_email');
    const session = await liveFinishSignIn('real-jwt', false, createApiClient({ baseUrl: 'https://api.test', fetch, getAccessToken: () => 'real-jwt' }));
    expect(auth).toEqual([null, null, 'Bearer real-jwt']);
    expect(session.token).toBe('real-jwt');
  });
  it('a wrong password keeps the server message', async () => {
    const client = createApiClient({ baseUrl: 'https://api.test', fetch: (async () => json({ success: false, message: 'Invalid email or password' })) as typeof fetch });
    await expect(liveBeginSignIn('a@b.com', 'x', client)).rejects.toThrow('Invalid email or password');
  });
});

describe('reset password', () => {
  it('needs at least 8 matching characters', () => {
    expect(newPasswordIssue('short', 'short')).toBe('Use at least 8 characters.');
    expect(newPasswordIssue('longenough', 'different1')).toBe('Passwords must match.');
    expect(newPasswordIssue('longenough', 'longenough')).toBeNull();
  });
  it('posts the link token and new password, and passes on reset_link_invalid', async () => {
    const bodies: unknown[] = [];
    const replies = [json({ message: 'Password changed' }), json({ detail: { code: 'reset_link_invalid', message: 'This reset link has expired or was already used.' } }, 400)];
    const api = createStepsApi({ baseUrl: 'https://api.test', fetch: (async (url: RequestInfo | URL, init?: RequestInit) => { bodies.push([String(url), JSON.parse(String(init?.body))]); return replies.shift() ?? json({}); }) as typeof fetch });
    await api.resetPassword('link-token', 'new-password');
    expect(bodies[0]).toEqual(['https://api.test/auth/password/reset', { token: 'link-token', password: 'new-password' }]);
    const failure = await api.resetPassword('old', 'new-password').catch((error: unknown) => error);
    expect(codeError(failure).message).toBe('This reset link has expired or was already used.');
  });
  it('groups an authenticator key in fours', () => expect(groupSecret('JBSWY3DPEHPK3PXP')).toBe('JBSW Y3DP EHPK 3PXP'));
});

describe('protect your account: which methods are offered', () => {
  it('offers only what the server lists, so no text-message card for ["totp","email"]', async () => {
    const { setupMethods } = await import('./signInSteps');
    expect(setupMethods(['totp', 'email']).map(item => item.method)).toEqual(['totp', 'email']);
  });
  it('offers all three when the reply carries no list', async () => {
    const { setupMethods } = await import('./signInSteps');
    expect(setupMethods(undefined).map(item => item.method)).toEqual(['totp', 'sms', 'email']);
  });
});
