import { describe, it, expect } from 'vitest';
import { validateBookingForm, hasErrors } from '../src/utils/validation';
import { buildEndOptions } from '../src/services/bookings';
import { getApiErrorMessage } from '../src/utils/apiError';
import { isAdminRole, homeForRole } from '../src/utils/role';

describe('validateBookingForm', () => {
  it('fails when endTime is null (stale cleared)', () => {
    const errors = validateBookingForm({
      roomId: 1,
      date: '2026-11-10',
      startTime: '10:00',
      endTime: null,
      reason: 'test',
    });
    expect(hasErrors(errors)).toBe(true);
    expect(errors.endTime).toBeTruthy();
  });
});

describe('buildEndOptions', () => {
  it('deduplicates options', () => {
    const slots = [
      { slot: '08:00', available: true },
      { slot: '08:00', available: true },
      { slot: '10:00', available: true },
    ];
    const result = buildEndOptions(slots, '08:00');
    expect(result).toEqual(['10:00', '12:00']);
  });

  it('returns empty for unknown start', () => {
    const slots = [{ slot: '08:00', available: true }];
    expect(buildEndOptions(slots, '09:00')).toEqual([]);
  });

  it('end options change when start changes (no stale endTime)', () => {
    const slots = [
      { slot: '08:00', available: true },
      { slot: '10:00', available: true },
      { slot: '12:00', available: true },
    ];
    const opts1 = buildEndOptions(slots, '08:00');
    const opts2 = buildEndOptions(slots, '10:00');
    expect(opts1).not.toEqual(opts2);
    expect(opts2).not.toContain('10:00');
  });

  it('stops when slot unavailable', () => {
    const slots = [
      { slot: '08:00', available: true },
      { slot: '10:00', available: false },
    ];
    expect(buildEndOptions(slots, '08:00')).toEqual(['10:00']);
  });
});

describe('getApiErrorMessage', () => {
  it('returns server message when present', () => {
    const err = { response: { status: 400, data: { message: 'bad' } } };
    expect(getApiErrorMessage(err)).toBe('bad');
  });

  it('returns generic 401 message', () => {
    const err = { response: { status: 401, data: {} } };
    expect(getApiErrorMessage(err)).toContain('تسجيل الدخول');
  });

  it('returns generic 409 message', () => {
    const err = { response: { status: 409, data: {} } };
    expect(getApiErrorMessage(err)).toContain('تعارض');
  });
});

describe('role', () => {
  it('admin only', () => {
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('administrator')).toBe(false);
    expect(isAdminRole('student')).toBe(false);
  });

  it('homeForRole', () => {
    expect(homeForRole('admin')).toBe('/admin');
    expect(homeForRole('student')).toBe('/student');
  });
});
