/**
 * The sign-in steps shared by sign-in, create account and accept invitation.
 * Every call sends the short-lived pending_token in the request body. It is never a session:
 * this module's client has no access-token hook, so it cannot be sent as a Bearer token.
 */
import { ApiError, apiErrorRecord, createApiClient } from '@/lib/api/apiClient';
import { API_URL } from '@/lib/api/config';
import type { StepReply } from './liveAuth';

export type MfaMethod = 'totp' | 'recovery' | 'sms' | 'email';
export const SETUP_METHODS: { method: Exclude<MfaMethod, 'recovery'>; title: string; text: string; recommended?: true }[] = [
  { method: 'totp', title: 'Authenticator app (most secure)', text: 'Codes from an app such as Google Authenticator, Microsoft Authenticator or 1Password.', recommended: true },
  { method: 'sms', title: 'Text message', text: 'We text a code to your mobile.' },
  { method: 'email', title: 'Email', text: 'We email a code to your address.' },
];
/** "Protect your account" offers only the methods the server lists; an older reply without a list offers all three. */
export function setupMethods(offered: readonly unknown[] | null | undefined) {
  if (!Array.isArray(offered)) return SETUP_METHODS;
  return SETUP_METHODS.filter(item => offered.includes(item.method));
}
export const METHOD_SWITCH: Record<MfaMethod, string> = { sms: 'Text me a code instead', email: 'Email me a code instead', recovery: 'Use a recovery code', totp: 'Use my authenticator app' };
export const METHOD_NAME: Record<string, string> = { totp: 'Authenticator app', sms: 'Text message', email: 'Email', recovery: 'Recovery code' };
export const isMfaMethod = (value: unknown): value is MfaMethod => value === 'totp' || value === 'recovery' || value === 'sms' || value === 'email';

export type StepScreen = 'verify_email' | 'mfa' | 'verify_phone' | 'choose_mfa' | 'confirm_totp' | 'recovery_codes' | 'done' | 'restart';
const SCREENS = new Set<string>(['verify_email', 'mfa', 'verify_phone', 'choose_mfa', 'confirm_totp']);
/** Which screen a step reply opens. New recovery codes are always shown before moving on. */
export function stepScreen(reply: StepReply | null | undefined): StepScreen {
  if (!reply) return 'restart';
  if (Array.isArray(reply.recovery_codes) && reply.recovery_codes.length) return 'recovery_codes';
  const step = reply.next_step ?? '';
  if (step === 'done') return reply.access_token ? 'done' : 'restart';
  if (step === 'confirm_totp') return reply.otpauth_uri || reply.secret ? 'confirm_totp' : 'restart';
  return SCREENS.has(step) ? step as StepScreen : 'restart';
}
/** Each reply carries a new pending_token; "send a code" replies only add where it was sent. */
export function mergeStep(previous: StepReply, next: StepReply | null | undefined): StepReply {
  const fresh = Object.fromEntries(Object.entries(next ?? {}).filter(([, value]) => value !== null && value !== undefined)) as StepReply;
  if (fresh.next_step) return { ...fresh, pending_token: fresh.pending_token ?? previous.pending_token ?? null };
  return { ...previous, ...fresh };
}
export function withoutRecoveryCodes(reply: StepReply): StepReply { const { recovery_codes: _codes, ...rest } = reply; return rest; }

export const SIGN_IN_EXPIRED = 'Your sign-in expired, please sign in again';
export type CodeError = {
  message: string;
  /** Empty the code box. */ clear: boolean;
  /** Offer "Resend code". */ resend: boolean;
  /** Seconds before another code can be sent. */ wait: number;
  /** Too many tries: stop submitting. */ locked: boolean;
  /** Go back to sign-in and start again. */ restart: boolean;
};
const base: CodeError = { message: '', clear: false, resend: false, wait: 0, locked: false, restart: false };
/** Turns any reply to a code or step request into what the screen should say and do. Never prints an object. */
export function codeError(error: unknown): CodeError {
  if (!(error instanceof ApiError)) return { ...base, message: error instanceof Error && error.message ? error.message : 'Something went wrong. Please try again.' };
  const detail = apiErrorRecord(error);
  const code = typeof detail?.['code'] === 'string' ? detail['code'] : '';
  const said = typeof detail?.['message'] === 'string' && detail['message'].trim() ? detail['message'] : '';
  if (error.status === 401 && code === 'sign_in_expired') return { ...base, message: SIGN_IN_EXPIRED, restart: true };
  if (error.status === 403 && code === 'step_out_of_order') return { ...base, message: 'Please sign in again to continue.', restart: true };
  if (code === 'code_incorrect') return { ...base, message: "That code isn't right.", clear: true };
  if (code === 'code_expired') return { ...base, message: 'That code has expired.', clear: true, resend: true };
  if (code === 'code_recently_sent') {
    const seconds = Number(detail?.['retry_after_seconds']);
    return { ...base, message: said || 'A code was sent a moment ago. Please wait before asking for another.', wait: Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 30 };
  }
  if (code === 'too_many_codes' || code === 'too_many_attempts') return { ...base, message: said || 'Too many attempts. Please try again later.', locked: true };
  if (error.status === 502 || error.status === 503) return { ...base, message: "We couldn't send the code just now. Try again shortly.", resend: true };
  return { ...base, message: said || (typeof error.detail === 'string' ? error.detail : error.message) };
}

/** Authenticator secrets are easier to type in groups of four. */
export const groupSecret = (secret: string) => (secret.replace(/\s+/g, '').match(/.{1,4}/g) ?? []).join(' ');
export const recoveryCodesText = (codes: string[]) => `Foresite recovery codes\nEach code works once. Keep them somewhere safe.\n\n${codes.join('\n')}\n`;
export const digitsOnly = (value: string, length = 6) => value.replace(/\D/g, '').slice(0, length);

export type InviteAcceptance = { invite_token: string; password: string; first_name: string; last_name: string; phone?: string };
export function createStepsApi(options: { baseUrl?: string; fetch?: typeof fetch } = {}) {
  // No getAccessToken on purpose: nothing here may ever send an Authorization header.
  const client = createApiClient({ baseUrl: options.baseUrl ?? API_URL ?? '', ...(options.fetch ? { fetch: options.fetch } : {}), timeoutMs: 20000 });
  const step = (path: string, body: Record<string, unknown>) => client.post<StepReply>(path, body);
  return {
    verifyEmail: (pending_token: string, code: string) => step('/auth/email/verify', { pending_token, code }),
    resendEmail: (pending_token: string) => step('/auth/email/send-code', { pending_token }),
    verifyMfa: (pending_token: string, method: MfaMethod, code: string) => step('/auth/mfa/verify', { pending_token, method, code }),
    sendMfa: (pending_token: string, method: MfaMethod) => step('/auth/mfa/send', { pending_token, method }),
    sendPhoneCode: (pending_token: string, phone: string) => step('/auth/phone/send-code', { pending_token, ...(phone.trim() ? { phone: phone.trim() } : {}) }),
    verifyPhone: (pending_token: string, code: string) => step('/auth/phone/verify', { pending_token, code }),
    chooseMfa: (pending_token: string, method: MfaMethod) => step('/auth/mfa/choose', { pending_token, method }),
    confirmTotp: (pending_token: string, code: string) => step('/auth/mfa/totp/confirm', { pending_token, code }),
    forgotPassword: (email: string) => client.post<{ message?: string }>('/auth/password/forgot', { email }),
    resetPassword: (token: string, password: string) => client.post<{ message?: string }>('/auth/password/reset', { token, password }),
    acceptInvite: (body: InviteAcceptance) => client.post<StepReply>('/invitations/accept', body),
  };
}
export type StepsApi = ReturnType<typeof createStepsApi>;

/** A new-password pair: at least 8 characters and matching. */
export function newPasswordIssue(password: string, confirm: string) {
  if (password.length < 8) return 'Use at least 8 characters.';
  if (password !== confirm) return 'Passwords must match.';
  return null;
}
export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
