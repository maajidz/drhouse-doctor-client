import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { doctorDashboardResponseSchema } from '@drhouse/types';

const sample = {
  doctor: {
    id: '11111111-1111-4111-8111-111111111111',
    full_name: 'Dr. Shah',
    gender: 'female' as const,
    phone_e164: '+919800000000',
    qualification: 'MBBS',
    specialties: ['Family medicine'],
    license_number: 'KA-1',
    license_region: 'KA',
    years_experience: 8,
    affiliations: [],
    photo_storage_ref: null,
    onboarding_state: 'approved' as const,
    verification_state: 'approved' as const,
  },
  preferences: {
    receiving_requests: true,
    radius_km: 7 as const,
    notification_sound_enabled: true,
    vibration_enabled: true,
    version: 1,
  },
  presence: {
    lat: 12.97,
    lng: 77.59,
    h3_res7: '8761892e4ffffff',
    effective_available: false,
    location_updated_at: '2026-12-12T00:00:00.000Z',
    version: 2,
  },
  offline_search_summary: { count: null, available: false },
  latest_consultation: null,
  active_booking_hint: null,
  start_receiving_allowed: true,
  start_blocked_reason: null,
  unavailable_reason: 'on_visit' as const,
};

describe('dashboard availability reason', () => {
  it('keeps unavailable_reason on the parsed dashboard', () => {
    const parsed = doctorDashboardResponseSchema.safeParse(sample);
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.unavailable_reason, 'on_visit');
    }
  });
});
