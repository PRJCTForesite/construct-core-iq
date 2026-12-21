/**
 * The signed-in client for the Foresite server: access token, chosen organisation, and
 * app-wide notices for replies that should open a friendly card instead of an error toast.
 */
import { createApiClient, isApiErrorCode, type ApiClient } from '@/lib/api/apiClient';
import { API_URL } from '@/lib/api/config';
import { liveAccessToken, liveOrganisationId } from './liveAuth';

export const API_NOTICE_EVENT = 'foresite:api-notice';
export type GuestKind = 'client' | 'trade';
export type ApiNotice =
  | { code: 'subscription_required' }
  | { code: 'guest_limit'; kind: GuestKind; message: string; projectId: string | null };

/** 402 subscription_required and 409 guest_limit open a card; every other reply is left to its caller. */
export function noticeFromReply(status: number, body: unknown, url: string): ApiNotice | null {
  const detail = body && typeof body === 'object' && 'detail' in body ? (body as { detail: unknown }).detail : null;
  if (!detail || typeof detail !== 'object') return null;
  const record = detail as Record<string, unknown>;
  if (status === 402 && record['code'] === 'subscription_required') return { code: 'subscription_required' };
  if (status === 409 && record['code'] === 'guest_limit') {
    const kind: GuestKind = record['kind'] === 'client' ? 'client' : 'trade';
    const message = typeof record['message'] === 'string' && record['message'].trim() ? record['message'] : `This project has used all of its ${kind} places.`;
    return { code: 'guest_limit', kind, message, projectId: /\/projects\/([^/?#]+)/.exec(url)?.[1] ?? null };
  }
  return null;
}
export const isNoticeError = (error: unknown) => isApiErrorCode(error, 402, 'subscription_required') || isApiErrorCode(error, 409, 'guest_limit');

export function createLiveClient(): ApiClient {
  const client = createApiClient({ baseUrl: API_URL ?? '', getAccessToken: liveAccessToken, getOrganisationId: liveOrganisationId, timeoutMs: 20000 });
  client.addResponseInterceptor(async (response, request) => {
    if ((response.status === 402 || response.status === 409) && typeof window !== 'undefined') {
      try {
        const notice = noticeFromReply(response.status, await response.clone().json(), request.url);
        if (notice) window.dispatchEvent(new CustomEvent<ApiNotice>(API_NOTICE_EVENT, { detail: notice }));
      } catch { /* not JSON: the caller reports it */ }
    }
    return response;
  });
  return client;
}
let shared: ApiClient | null = null;
/** One shared signed-in client for browser code. */
export function liveClient(): ApiClient { shared ??= createLiveClient(); return shared; }
