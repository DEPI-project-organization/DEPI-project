import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminDashboard from '../src/pages/admin/AdminDashboard';
import MyReports from '../src/pages/student/MyReports';

vi.mock('../src/services/reports', () => ({
  fetchReports: vi.fn(),
  fetchReportStats: vi.fn(),
  fetchReport: vi.fn(),
  fetchReportComments: vi.fn(),
}));

vi.mock('../src/services/bookings', () => ({
  fetchBookingStats: vi.fn(),
}));

vi.mock('../src/services/announcements', () => ({
  fetchAnnouncementStats: vi.fn(),
}));

import {
  fetchReports,
  fetchReportStats,
  fetchReport,
  fetchReportComments,
} from '../src/services/reports';
import { fetchBookingStats } from '../src/services/bookings';
import { fetchAnnouncementStats } from '../src/services/announcements';

afterEach(() => {
  cleanup();
});

function makeReport(overrides = {}) {
  return {
    id: 1,
    userId: 10,
    studentName: 'طالب الاختبار',
    type: 'electricity',
    location: 'المختبر',
    description: 'وصف البلاغ',
    imageUrl: null,
    status: 'new',
    rejectReason: null,
    createdAt: '2026-11-01T10:00:00.000Z',
    rating: null,
    ...overrides,
  };
}

describe('S-5 AdminDashboard: stats come from aggregate endpoints', () => {
  beforeEach(() => {
    vi.mocked(fetchReports).mockReset();
    vi.mocked(fetchReportStats).mockReset();
    vi.mocked(fetchBookingStats).mockReset();
    vi.mocked(fetchAnnouncementStats).mockReset();

    vi.mocked(fetchReportStats).mockResolvedValue({ total: 42, newCount: 7 });
    vi.mocked(fetchBookingStats).mockResolvedValue({ pending: 3 });
    vi.mocked(fetchAnnouncementStats).mockResolvedValue({ pending: 2 });
    vi.mocked(fetchReports).mockResolvedValue({
      reports: [
        makeReport({ id: 1 }),
        makeReport({ id: 2, status: 'in_progress' }),
        makeReport({ id: 3, status: 'done' }),
        makeReport({ id: 4, status: 'rejected' }),
      ],
      total: 4,
    });
  });

  it('renders counts from the stats endpoints, not from the reports list', async () => {
    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    expect(await screen.findByText('42')).toBeTruthy();
    expect(await screen.findByText('7')).toBeTruthy();
    expect(await screen.findByText('3')).toBeTruthy();
    expect(await screen.findByText('2')).toBeTruthy();

    expect(fetchReportStats).toHaveBeenCalledTimes(1);
    expect(fetchBookingStats).toHaveBeenCalledTimes(1);
    expect(fetchAnnouncementStats).toHaveBeenCalledTimes(1);
  });

  it('fetches only a bounded recent-reports page (limit: 4)', async () => {
    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    await screen.findByText('42');

    expect(fetchReports).toHaveBeenCalledTimes(1);
    expect(fetchReports).toHaveBeenCalledWith({
      limit: 4,
      signal: expect.any(AbortSignal),
    });
  });
});

describe('S-4 MyReports: rating comes from the batched list query', () => {
  beforeEach(() => {
    vi.mocked(fetchReports).mockReset();
    vi.mocked(fetchReport).mockReset();
    vi.mocked(fetchReportComments).mockReset();

    vi.mocked(fetchReportComments).mockResolvedValue([
      {
        id: 100,
        userId: 99,
        userName: 'الإدارة',
        userRole: 'admin',
        isAdmin: true,
        text: 'تمت المعالجة',
        createdAt: '2026-11-02T10:00:00.000Z',
      },
    ]);
  });

  it('shows the rating from the list item without a per-report fetchReport call', async () => {
    vi.mocked(fetchReports).mockResolvedValue({
      reports: [makeReport({ id: 5, rating: { stars: 5, comment: 'ممتاز' } })],
      total: 1,
    });

    render(
      <MemoryRouter>
        <MyReports />
      </MemoryRouter>
    );

    expect(await screen.findByText(/5 من 5/)).toBeTruthy();
    expect(await screen.findByText(/تمت المعالجة/)).toBeTruthy();

    expect(fetchReports).toHaveBeenCalledTimes(1);
    expect(fetchReportComments).toHaveBeenCalledWith(5);
    expect(fetchReport).not.toHaveBeenCalled();
  });

  it('shows the unrated state from the list item for reports without a rating', async () => {
    vi.mocked(fetchReports).mockResolvedValue({
      reports: [makeReport({ id: 6, rating: null })],
      total: 1,
    });

    render(
      <MemoryRouter>
        <MyReports />
      </MemoryRouter>
    );

    expect(await screen.findByText(/غير مقيّم بعد/)).toBeTruthy();
    expect(fetchReport).not.toHaveBeenCalled();
  });
});
