import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import MyBookings from '../src/pages/student/MyBookings';
import AdminBookings from '../src/pages/admin/AdminBookings';
import {
  RESERVATION_STATUSES,
  BOOKING_REQUEST_STATUSES,
  RESERVATION_STATUS_FILTERS,
  RESERVATION_STATUS_FILTER_TO_API,
} from '../src/constants/statuses';

vi.mock('../src/services/bookings', () => ({
  fetchBookings: vi.fn(),
  cancelBooking: vi.fn(),
  approveBooking: vi.fn(),
  rejectBooking: vi.fn(),
}));

vi.mock('../src/services/announcements', () => ({
  fetchReviewAnnouncements: vi.fn(),
  createOfficialAnnouncement: vi.fn(),
}));

import { fetchBookings, cancelBooking } from '../src/services/bookings';
import { fetchReviewAnnouncements } from '../src/services/announcements';

afterEach(() => {
  cleanup();
});

const cancelledBooking = {
  id: 1,
  roomId: 1,
  roomName: 'قاعة المحاضرات',
  userId: 1,
  userName: 'طالب',
  date: '2027-06-01',
  startTime: '08:00',
  endTime: '10:00',
  reason: null,
  status: 'cancelled',
  rejectReason: 'أُلغي بواسطة الطالب',
  createdAt: '2026-11-01T10:00:00.000Z',
};

const pendingBooking = {
  id: 2,
  roomId: 1,
  roomName: 'قاعة المحاضرات',
  userId: 1,
  userName: 'طالب',
  date: '2027-06-02',
  startTime: '10:00',
  endTime: '12:00',
  reason: 'دراسة',
  status: 'pending',
  rejectReason: null,
  createdAt: '2026-11-02T10:00:00.000Z',
};

describe('B-8 status constants', () => {
  it('exposes a cancelled label for student and admin booking badges', () => {
    expect(RESERVATION_STATUSES.cancelled).toEqual({
      label: 'ملغي',
      tone: expect.any(String),
    });
    expect(BOOKING_REQUEST_STATUSES.cancelled).toEqual({
      label: 'ملغي',
      tone: expect.any(String),
    });
  });

  it('includes cancelled in the student filter pills and API mapping', () => {
    expect(RESERVATION_STATUS_FILTERS).toContain('ملغي');
    expect(RESERVATION_STATUS_FILTER_TO_API['ملغي']).toBe('cancelled');
  });
});

describe('MyBookings with cancelled bookings', () => {
  beforeEach(() => {
    vi.mocked(fetchBookings).mockReset();
    vi.mocked(cancelBooking).mockReset();
    vi.mocked(fetchBookings).mockResolvedValue([cancelledBooking, pendingBooking]);
    vi.mocked(cancelBooking).mockResolvedValue({ message: 'تم إلغاء الحجز' });
  });

  it('shows the cancelled state and its reason without losing the row', async () => {
    render(<MyBookings />);

    expect(await screen.findByText(/أُلغي بواسطة الطالب/)).toBeTruthy();
    expect(screen.getAllByText('ملغي').length).toBeGreaterThanOrEqual(2);
  });

  it('offers cancel only for pending bookings, not for cancelled ones', async () => {
    render(<MyBookings />);

    await screen.findByText(/أُلغي بواسطة الطالب/);
    const cancelButtons = screen.getAllByRole('button', { name: 'إلغاء' });
    expect(cancelButtons.length).toBe(1);
  });
});

describe('AdminBookings with cancelled bookings', () => {
  beforeEach(() => {
    vi.mocked(fetchBookings).mockReset();
    vi.mocked(fetchReviewAnnouncements).mockReset();
    vi.mocked(fetchBookings).mockResolvedValue([
      { ...cancelledBooking, rejectReason: 'أُلغي بواسطة الإدارة', userName: 'طالب' },
      { ...pendingBooking, id: 3, status: 'approved', rejectReason: null },
    ]);
    vi.mocked(fetchReviewAnnouncements).mockResolvedValue([]);
  });

  it('renders the admin bookings page (regression: component must return JSX)', async () => {
    render(<AdminBookings />);

    expect(await screen.findByText('طلبات الحجز والإعلانات')).toBeTruthy();
  });

  it('shows the cancelled badge and hides the cancel button for cancelled rows', async () => {
    render(<AdminBookings />);

    expect(await screen.findByText(/أُلغي بواسطة الإدارة/)).toBeTruthy();
    expect(screen.getByText('ملغي')).toBeTruthy();

    const cancelButtons = screen.getAllByRole('button', { name: 'إلغاء' });
    expect(cancelButtons.length).toBe(1);
  });
});
