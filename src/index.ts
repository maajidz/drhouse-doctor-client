/**
 * Platform-agnostic doctor API client. Do not import react-native or expo here.
 */
import {
  doctorConsultationDetailResponseSchema,
  doctorConsultationsResponseSchema,
  doctorDashboardResponseSchema,
  doctorIncomingAcceptResponseSchema,
  doctorIncomingDeclineResponseSchema,
  doctorIncomingDetailSchema,
  doctorIncomingResponseSchema,
  doctorDeviceRegisterResponseSchema,
  doctorDeviceRevokeResponseSchema,
  doctorLocationSessionResponseSchema,
  doctorNotificationSessionResponseSchema,
  doctorInvitationBindPhoneResponseSchema,
  doctorInvitationRedeemResponseSchema,
  doctorOfflineSearchSummarySchema,
  doctorPhoneOtpSendResponseSchema,
  doctorPhoneOtpVerifyResponseSchema,
  doctorPreferencesSchema,
  doctorPresenceSummarySchema,
  doctorStartReceivingResponseSchema,
  doctorSessionExchangeResponseSchema,
  bookingGetResponseSchema,
  clinicalSnapshotSchema,
  doctorClinicalSnapshotSchema,
  visitTransitionRequestSchema,
  visitTransitionResponseSchema,
  truecallerCallbackResponseSchema,
  truecallerInitResponseSchema,
  truecallerStatusResponseSchema,
  type DoctorConsultationsQuery,
  type DoctorDashboardResponse,
  type DoctorDeviceRegisterRequest,
  type DoctorDeviceRevokeRequest,
  type DoctorIncomingActionRequest,
  type DoctorIncomingQuery,
  type DoctorPreferencesPatchRequest,
  type DoctorPresencePatchRequest,
  type DoctorStartReceivingRequest,
  type ConsentWriteRequest,
  type NoteWriteRequest,
  type TruecallerCallbackRequest,
  type TruecallerInitRequest,
  type VisitLocationSampleRequest,
  type VisitTransitionRequest,
  type VitalKind,
  type VitalWriteRequest,
} from '@drhouse/types';
import { ZodError } from 'zod';

export type LocationSample = {
  lat: number;
  lng: number;
  capturedAt: string;
};

export const doctorQueryKeys = {
  dashboard: ['doctor', 'dashboard'] as const,
  consultations: (search: string) => ['doctor', 'consultations', search] as const,
  booking: (bookingId: string) => ['doctor', 'booking', bookingId] as const,
  clinical: (bookingId: string) => ['doctor', 'clinical', bookingId] as const,
};

export class DoctorClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'DoctorClientError';
  }
}

export function newIdempotencyKey(): string {
  const random = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : undefined;
  if (random && random.length >= 8) {
    return random;
  }
  return `idem-${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
}

type DoctorClientOptions = {
  baseUrl: string;
  getAccessToken: () => Promise<string | null>;
};

export function createDoctorClient(options: DoctorClientOptions) {
  const baseUrl = options.baseUrl.replace(/\/$/, '');

  async function requestNoContent(
    path: string,
    init: { method: string; body?: unknown; token?: boolean },
  ): Promise<void> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (init.token !== false) {
      const token = await options.getAccessToken();
      if (!token) {
        throw new DoctorClientError('Sign in to continue', 401, 'unauthorized');
      }
      headers.Authorization = `Bearer ${token}`;
    }
    const response = await fetch(`${baseUrl}${path}`, {
      method: init.method,
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    if (response.ok) {
      return;
    }
    const payload = await response.json().catch(() => null);
    const error = payload as { error?: { code?: string; message?: string } } | null;
    throw new DoctorClientError(
      error?.error?.message ?? 'Request failed',
      response.status,
      error?.error?.code ?? 'request_failed',
    );
  }

  async function request<T>(
    path: string,
    init: { method?: string; body?: unknown; token?: boolean; idempotencyKey?: string; schema: { parse: (value: unknown) => T } },
  ): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (init.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (init.idempotencyKey) {
      headers['Idempotency-Key'] = init.idempotencyKey;
    }
    if (init.token !== false) {
      const token = await options.getAccessToken();
      if (!token) {
        throw new DoctorClientError('Sign in to continue', 401, 'unauthorized');
      }
      headers.Authorization = `Bearer ${token}`;
    }
    const response = await fetch(`${baseUrl}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const error = payload as { error?: { code?: string; message?: string } } | null;
      throw new DoctorClientError(
        error?.error?.message ?? 'Request failed',
        response.status,
        error?.error?.code ?? 'request_failed',
      );
    }
    try {
      return init.schema.parse(payload);
    } catch (caught: unknown) {
      if (caught instanceof ZodError) {
        const detail = caught.issues
          .map((issue) => issue.path.join('.'))
          .filter(Boolean)
          .slice(0, 3)
          .join(', ');
        throw new DoctorClientError(
          detail ? `Home data was invalid (${detail})` : 'Home data was invalid',
          502,
          'invalid_response',
        );
      }
      throw caught;
    }
  }

  return {
    sendOtp(phone: string) {
      return request('/v1/auth/doctor/phone-otp/send', {
        method: 'POST',
        token: false,
        body: { phone },
        schema: doctorPhoneOtpSendResponseSchema,
      });
    },
    verifyOtp(requestNonce: string, code: string) {
      return request('/v1/auth/doctor/phone-otp/verify', {
        method: 'POST',
        token: false,
        body: { request_nonce: requestNonce, code },
        schema: doctorPhoneOtpVerifyResponseSchema,
      });
    },
    exchangeSession(requestNonce: string, exchangeToken: string) {
      return request('/v1/auth/doctor/session/exchange', {
        method: 'POST',
        token: false,
        body: { request_nonce: requestNonce, exchange_token: exchangeToken },
        schema: doctorSessionExchangeResponseSchema,
      });
    },
    initTruecaller(body: TruecallerInitRequest) {
      return request('/v1/auth/doctor/truecaller/init', {
        method: 'POST',
        token: false,
        body,
        schema: truecallerInitResponseSchema,
      });
    },
    completeTruecaller(body: TruecallerCallbackRequest) {
      return request('/v1/auth/truecaller/callback', {
        method: 'POST',
        token: false,
        body,
        schema: truecallerCallbackResponseSchema,
      });
    },
    truecallerStatus(requestNonce: string) {
      return request(`/v1/auth/doctor/truecaller/status?request_nonce=${encodeURIComponent(requestNonce)}`, {
        token: false,
        schema: truecallerStatusResponseSchema,
      });
    },
    redeemInvite(code: string, idempotencyKey = newIdempotencyKey()) {
      return request('/v1/doctors/invitations/redeem', {
        method: 'POST',
        token: false,
        idempotencyKey,
        body: { code },
        schema: doctorInvitationRedeemResponseSchema,
      });
    },
    bindPhone(continuationToken: string, idempotencyKey = newIdempotencyKey()) {
      return request('/v1/doctors/invitations/bind-phone', {
        method: 'POST',
        idempotencyKey,
        body: { continuation_token: continuationToken },
        schema: doctorInvitationBindPhoneResponseSchema,
      });
    },
    dashboard(): Promise<DoctorDashboardResponse> {
      return request('/v1/doctors/me/dashboard', { schema: doctorDashboardResponseSchema });
    },
    patchPreferences(body: DoctorPreferencesPatchRequest, idempotencyKey = newIdempotencyKey()) {
      return request('/v1/doctors/me/preferences', {
        method: 'PATCH',
        idempotencyKey,
        body,
        schema: doctorPreferencesSchema,
      });
    },
    locationSession() {
      return request('/v1/doctors/me/location-session', {
        method: 'POST',
        schema: doctorLocationSessionResponseSchema,
      });
    },
    notificationSession() {
      return request('/v1/doctors/me/notification-session', {
        method: 'POST',
        schema: doctorNotificationSessionResponseSchema,
      });
    },
    registerDevice(body: DoctorDeviceRegisterRequest) {
      return request('/v1/doctors/me/devices', {
        method: 'POST',
        body,
        schema: doctorDeviceRegisterResponseSchema,
      });
    },
    revokeDevice(body: DoctorDeviceRevokeRequest) {
      return request('/v1/doctors/me/devices/revoke', {
        method: 'POST',
        body,
        schema: doctorDeviceRevokeResponseSchema,
      });
    },
    incomingList(query: Partial<DoctorIncomingQuery> = {}) {
      const params = new URLSearchParams();
      if (query.cursor) params.set('cursor', query.cursor);
      if (query.limit) params.set('limit', String(query.limit));
      const suffix = params.toString();
      return request(`/v1/doctors/incoming${suffix ? `?${suffix}` : ''}`, {
        schema: doctorIncomingResponseSchema,
      });
    },
    incomingRequest(requestId: string) {
      return request(`/v1/doctors/incoming/${requestId}`, { schema: doctorIncomingDetailSchema });
    },
    acceptIncoming(requestId: string, body: DoctorIncomingActionRequest, idempotencyKey = newIdempotencyKey()) {
      return request(`/v1/doctors/incoming/${requestId}/accept`, {
        method: 'POST',
        idempotencyKey,
        body,
        schema: doctorIncomingAcceptResponseSchema,
      });
    },
    declineIncoming(requestId: string, body: DoctorIncomingActionRequest, idempotencyKey = newIdempotencyKey()) {
      return request(`/v1/doctors/incoming/${requestId}/decline`, {
        method: 'POST',
        idempotencyKey,
        body,
        schema: doctorIncomingDeclineResponseSchema,
      });
    },
    startReceiving(body: DoctorStartReceivingRequest, idempotencyKey = newIdempotencyKey()) {
      return request('/v1/doctors/me/receiving/start', {
        method: 'POST',
        idempotencyKey,
        body,
        schema: doctorStartReceivingResponseSchema,
      });
    },
    patchPresence(body: DoctorPresencePatchRequest, idempotencyKey = newIdempotencyKey()) {
      return request('/v1/doctors/me/presence', {
        method: 'PATCH',
        idempotencyKey,
        body,
        schema: doctorPresenceSummarySchema,
      });
    },
    offlineSummary(radiusKm: number) {
      return request(`/v1/doctors/me/offline-search-summary?radius_km=${radiusKm}`, {
        schema: doctorOfflineSearchSummarySchema,
      });
    },
    consultations(query: Partial<DoctorConsultationsQuery> = {}) {
      const params = new URLSearchParams();
      if (query.cursor) params.set('cursor', query.cursor);
      if (query.limit) params.set('limit', String(query.limit));
      if (query.q) params.set('q', query.q);
      if (query.search_by) params.set('search_by', query.search_by);
      const queryString = params.toString();
      const suffix = queryString ? `?${queryString}` : '';
      return request(`/v1/doctors/me/consultations${suffix}`, { schema: doctorConsultationsResponseSchema });
    },
    consultation(bookingId: string) {
      return request(`/v1/doctors/me/consultations/${bookingId}`, { schema: doctorConsultationDetailResponseSchema });
    },
    getBooking(bookingId: string) {
      return request(`/v1/bookings/${bookingId}`, { schema: bookingGetResponseSchema });
    },
    transitionBooking(bookingId: string, body: VisitTransitionRequest, idempotencyKey = newIdempotencyKey()) {
      return request(`/v1/bookings/${bookingId}/transition`, {
        method: 'POST',
        idempotencyKey,
        body,
        schema: visitTransitionResponseSchema,
      });
    },
    postVisitLocationSample(bookingId: string, body: VisitLocationSampleRequest) {
      return requestNoContent(`/v1/bookings/${bookingId}/location-samples`, {
        method: 'POST',
        body,
      });
    },
    recordConsent(bookingId: string, body: ConsentWriteRequest, idempotencyKey = newIdempotencyKey()) {
      return request(`/v1/bookings/${bookingId}/consents`, {
        method: 'POST',
        idempotencyKey,
        body,
        schema: doctorClinicalSnapshotSchema,
      });
    },
    writeVital(bookingId: string, kind: VitalKind, body: VitalWriteRequest, idempotencyKey = newIdempotencyKey()) {
      return request(`/v1/bookings/${bookingId}/vitals/${kind}`, {
        method: 'PUT',
        idempotencyKey,
        body,
        schema: doctorClinicalSnapshotSchema,
      });
    },
    writeNote(bookingId: string, body: NoteWriteRequest, idempotencyKey = newIdempotencyKey()) {
      return request(`/v1/bookings/${bookingId}/notes`, {
        method: 'PUT',
        idempotencyKey,
        body,
        schema: doctorClinicalSnapshotSchema,
      });
    },
    readClinical(bookingId: string) {
      return request(`/v1/bookings/${bookingId}/clinical`, {
        schema: clinicalSnapshotSchema,
      });
    },
  };
}

export type DoctorClient = ReturnType<typeof createDoctorClient>;
