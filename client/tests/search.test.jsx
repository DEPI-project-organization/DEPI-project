import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../src/services/reports', () => ({
  fetchReports: vi.fn(),
  fetchReportStats: vi.fn(),
  fetchReport: vi.fn(),
  fetchReportComments: vi.fn(),
}));

vi.mock('../src/services/bookings', () => ({
  fetchBookings: vi.fn(),
  approveBooking: vi.fn(),
  rejectBooking: vi.fn(),
  cancelBooking: vi.fn(),
}));

vi.mock('../src/services/announcements', () => ({
  fetchReviewAnnouncements: vi.fn(),
  fetchPublishedAnnouncements: vi.fn(),
  fetchMyAnnouncements: vi.fn(),
  approveAnnouncement: vi.fn(),
  rejectAnnouncement: vi.fn(),
}));

import AdminReports from '../src/pages/admin/AdminReports';
import AdminBookings from '../src/pages/admin/AdminBookings';
import AdminAnnouncements from '../src/pages/admin/AdminAnnouncements';
import StudentAnnouncements from '../src/pages/student/StudentAnnouncements';
import { fetchReports } from '../src/services/reports';
import { fetchBookings } from '../src/services/bookings';
import {
  fetchReviewAnnouncements,
  fetchPublishedAnnouncements,
  fetchMyAnnouncements,
} from '../src/services/announcements';

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function settleDebounce(ms = 350) {
  await act(async () => {
    await wait(ms);
  });
  await act(async () => {});
}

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

function makeBooking(overrides = {}) {
  return {
    id: 1,
    roomId: 1,
    roomName: 'قاعة المحاضرات',
    userId: 10,
    userName: 'طالب الاختبار',
    date: '2027-06-01',
    startTime: '08:00',
    endTime: '10:00',
    reason: null,
    status: 'pending',
    rejectReason: null,
    createdAt: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeAnnouncement(overrides = {}) {
  return {
    id: 1,
    userId: 10,
    userName: 'طالب الاختبار',
    kind: 'event',
    title: 'إعلان',
    body: 'نص الإعلان',
    contact: null,
    status: 'pending',
    rejectReason: null,
    createdAt: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchReports).mockResolvedValue({ reports: [makeReport()], total: 1 });
  vi.mocked(fetchBookings).mockResolvedValue([makeBooking()]);
  vi.mocked(fetchReviewAnnouncements).mockResolvedValue([]);
  vi.mocked(fetchPublishedAnnouncements).mockResolvedValue([]);
  vi.mocked(fetchMyAnnouncements).mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
});

describe('A-29 AdminReports functional search', () => {
  it('debounce: does not request per keystroke and sends one settled query', async () => {
    render(
      <MemoryRouter>
        <AdminReports />
      </MemoryRouter>
    );
    await act(async () => {});
    expect(fetchReports).toHaveBeenCalledTimes(1);

    const input = screen.getByPlaceholderText(/ابحث باسم الطالب/);
    fireEvent.change(input, { target: { value: 'أ' } });
    fireEvent.change(input, { target: { value: 'أح' } });
    fireEvent.change(input, { target: { value: 'أحمد' } });

    await act(async () => {
      await wait(200);
    });
    expect(fetchReports).toHaveBeenCalledTimes(1);

    await settleDebounce(250);
    expect(fetchReports).toHaveBeenCalledTimes(2);
    expect(fetchReports.mock.calls[1][0]).toEqual(
      expect.objectContaining({ status: 'all', search: 'أحمد' })
    );
  });

  it('renders the server-filtered results for an existing match', async () => {
    vi.mocked(fetchReports).mockResolvedValue({
      reports: [makeReport({ id: 7, studentName: 'أحمد بحث', location: 'معمل الفيزياء' })],
      total: 1,
    });

    render(
      <MemoryRouter>
        <AdminReports />
      </MemoryRouter>
    );
    await act(async () => {});

    fireEvent.change(screen.getByPlaceholderText(/ابحث باسم الطالب/), {
      target: { value: 'أحمد' },
    });
    await settleDebounce();

    expect(await screen.findByText(/أحمد بحث - كهرباء - معمل الفيزياء/)).toBeTruthy();
    expect(fetchReports).toHaveBeenCalledTimes(2);
    expect(fetchReports.mock.calls[1][0]).toEqual(
      expect.objectContaining({ search: 'أحمد' })
    );
  });

  it('shows the no-results message when the search matches nothing', async () => {
    vi.mocked(fetchReports)
      .mockResolvedValueOnce({ reports: [makeReport()], total: 1 })
      .mockResolvedValueOnce({ reports: [], total: 0 });

    render(
      <MemoryRouter>
        <AdminReports />
      </MemoryRouter>
    );
    await act(async () => {});

    fireEvent.change(screen.getByPlaceholderText(/ابحث باسم الطالب/), {
      target: { value: 'غير موجود' },
    });
    await settleDebounce();

    expect(await screen.findByText('لا توجد نتائج مطابقة لبحثك')).toBeTruthy();
  });

  it('clearing the search restores the original unfiltered list', async () => {
    vi.mocked(fetchReports)
      .mockResolvedValueOnce({ reports: [makeReport({ id: 1, studentName: 'الأول' })], total: 1 })
      .mockResolvedValueOnce({ reports: [makeReport({ id: 1, studentName: 'الأول' })], total: 1 })
      .mockResolvedValueOnce({
        reports: [
          makeReport({ id: 1, studentName: 'الأول' }),
          makeReport({ id: 2, studentName: 'الثاني' }),
        ],
        total: 2,
      });

    render(
      <MemoryRouter>
        <AdminReports />
      </MemoryRouter>
    );
    await act(async () => {});

    fireEvent.change(screen.getByPlaceholderText(/ابحث باسم الطالب/), {
      target: { value: 'الأول' },
    });
    await settleDebounce();
    expect(await screen.findByText(/الأول -/)).toBeTruthy();
    expect(screen.queryByText(/الثاني -/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'مسح البحث' }));
    await settleDebounce();

    expect(await screen.findByText(/الثاني -/)).toBeTruthy();
    expect(fetchReports).toHaveBeenCalledTimes(3);
    expect(fetchReports.mock.calls[2][0]).toEqual(
      expect.objectContaining({ search: '' })
    );
  });

  it('whitespace-only query sends nothing; surrounding spaces are trimmed', async () => {
    render(
      <MemoryRouter>
        <AdminReports />
      </MemoryRouter>
    );
    await act(async () => {});

    const input = screen.getByPlaceholderText(/ابحث باسم الطالب/);
    fireEvent.change(input, { target: { value: '   ' } });
    await settleDebounce();
    expect(fetchReports).toHaveBeenCalledTimes(1);

    fireEvent.change(input, { target: { value: '  أحمد  ' } });
    await settleDebounce();
    expect(fetchReports).toHaveBeenCalledTimes(2);
    expect(fetchReports.mock.calls[1][0]).toEqual(
      expect.objectContaining({ search: 'أحمد' })
    );
  });

  it('combines the active status filter with the search in one request', async () => {
    render(
      <MemoryRouter>
        <AdminReports />
      </MemoryRouter>
    );
    await act(async () => {});

    fireEvent.change(screen.getByPlaceholderText(/ابحث باسم الطالب/), {
      target: { value: 'معمل' },
    });
    await settleDebounce();
    expect(fetchReports).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'تمت' }));
    await act(async () => {});

    expect(fetchReports).toHaveBeenCalledTimes(3);
    expect(fetchReports.mock.calls[2][0]).toEqual(
      expect.objectContaining({ status: 'done', search: 'معمل' })
    );
  });

  it('a slower earlier response never replaces newer search results', async () => {
    const slow = deferred();
    vi.mocked(fetchReports)
      .mockResolvedValueOnce({
        reports: [makeReport({ id: 1, studentName: 'تقرير أولي' })],
        total: 1,
      })
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce({
        reports: [makeReport({ id: 2, studentName: 'تقرير حديث' })],
        total: 1,
      });

    render(
      <MemoryRouter>
        <AdminReports />
      </MemoryRouter>
    );
    await act(async () => {});

    const input = screen.getByPlaceholderText(/ابحث باسم الطالب/);

    fireEvent.change(input, { target: { value: 'قديم' } });
    await settleDebounce();

    fireEvent.change(input, { target: { value: 'حديث' } });
    await settleDebounce();
    expect(await screen.findByText(/تقرير حديث -/)).toBeTruthy();

    await act(async () => {
      slow.resolve({
        reports: [makeReport({ id: 3, studentName: 'تقرير متأخر' })],
        total: 1,
      });
      await slow.promise;
    });

    expect(screen.queryByText(/تقرير متأخر -/)).toBeNull();
    expect(screen.getByText(/تقرير حديث -/)).toBeTruthy();
  });

  it('a failed search shows the error state and retry refetches', async () => {
    vi.mocked(fetchReports)
      .mockResolvedValueOnce({ reports: [makeReport({ id: 1, studentName: 'سليم' })], total: 1 })
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce({
        reports: [makeReport({ id: 4, studentName: 'سليم بعد إعادة المحاولة' })],
        total: 1,
      });

    render(
      <MemoryRouter>
        <AdminReports />
      </MemoryRouter>
    );
    await act(async () => {});

    fireEvent.change(screen.getByPlaceholderText(/ابحث باسم الطالب/), {
      target: { value: 'أحمد' },
    });
    await settleDebounce();

    expect(await screen.findByRole('button', { name: 'إعادة المحاولة' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    await act(async () => {});

    expect(fetchReports).toHaveBeenCalledTimes(3);
    expect(await screen.findByText(/سليم بعد إعادة المحاولة -/)).toBeTruthy();
  });
});

describe('A-29 AdminAnnouncements functional search', () => {
  it('searches the admin review endpoint and combines with the status filter', async () => {
    render(
      <MemoryRouter>
        <AdminAnnouncements />
      </MemoryRouter>
    );
    await act(async () => {});
    expect(fetchReviewAnnouncements).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByPlaceholderText(/ابحث في عنوان الإعلان/), {
      target: { value: 'مؤتمر' },
    });
    await settleDebounce();

    expect(fetchReviewAnnouncements).toHaveBeenCalledTimes(2);
    expect(fetchReviewAnnouncements.mock.calls[1][0]).toEqual(
      expect.objectContaining({ status: 'all', search: 'مؤتمر' })
    );

    fireEvent.click(screen.getByRole('button', { name: 'بانتظار المراجعة' }));
    await act(async () => {});

    expect(fetchReviewAnnouncements).toHaveBeenCalledTimes(3);
    expect(fetchReviewAnnouncements.mock.calls[2][0]).toEqual(
      expect.objectContaining({ status: 'pending', search: 'مؤتمر' })
    );
  });
});

describe('A-29 AdminBookings functional search', () => {
  it('refetches only the bookings list, not the pending announcements panel', async () => {
    render(
      <MemoryRouter>
        <AdminBookings />
      </MemoryRouter>
    );
    await act(async () => {});
    expect(fetchBookings).toHaveBeenCalledTimes(1);
    expect(fetchReviewAnnouncements).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByPlaceholderText(/ابحث باسم الطالب أو القاعة/), {
      target: { value: 'قاعة' },
    });
    await settleDebounce();

    expect(fetchBookings).toHaveBeenCalledTimes(2);
    expect(fetchBookings.mock.calls[1][0]).toEqual(
      expect.objectContaining({ search: 'قاعة' })
    );
    expect(fetchReviewAnnouncements).toHaveBeenCalledTimes(1);
  });
});

describe('A-29 StudentAnnouncements client-side search', () => {
  it('filters published announcements without sending new requests', async () => {
    vi.mocked(fetchPublishedAnnouncements).mockResolvedValue([
      makeAnnouncement({ id: 1, title: 'مؤتمر السنوي', body: 'التسجيل مفتوح', kind: 'event' }),
      makeAnnouncement({ id: 2, title: 'مفاتيح مفقودة', body: 'في المكتبة', kind: 'lost' }),
    ]);
    vi.mocked(fetchMyAnnouncements).mockResolvedValue([
      makeAnnouncement({ id: 9, title: 'إعلان خاص بي', status: 'pending' }),
    ]);

    render(
      <MemoryRouter>
        <StudentAnnouncements />
      </MemoryRouter>
    );
    expect(await screen.findByText('مؤتمر السنوي')).toBeTruthy();
    expect(screen.getByText('مفاتيح مفقودة')).toBeTruthy();
    expect(fetchPublishedAnnouncements).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByPlaceholderText(/ابحث في الإعلانات/), {
      target: { value: 'مؤتمر' },
    });

    expect(screen.getByText('مؤتمر السنوي')).toBeTruthy();
    expect(screen.queryByText('مفاتيح مفقودة')).toBeNull();
    expect(fetchPublishedAnnouncements).toHaveBeenCalledTimes(1);
  });

  it('shows the no-results message and clearing restores the list', async () => {
    vi.mocked(fetchPublishedAnnouncements).mockResolvedValue([
      makeAnnouncement({ id: 1, title: 'مؤتمر السنوي', body: 'التسجيل مفتوح', kind: 'event' }),
      makeAnnouncement({ id: 2, title: 'مفاتيح مفقودة', body: 'في المكتبة', kind: 'lost' }),
    ]);

    render(
      <MemoryRouter>
        <StudentAnnouncements />
      </MemoryRouter>
    );
    expect(await screen.findByText('مؤتمر السنوي')).toBeTruthy();

    const input = screen.getByPlaceholderText(/ابحث في الإعلانات/);
    fireEvent.change(input, { target: { value: 'زززز' } });
    expect(await screen.findByText('لا توجد إعلانات مطابقة')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'مسح البحث' }));
    expect(await screen.findByText('مفاتيح مفقودة')).toBeTruthy();
    expect(screen.queryByText('لا توجد إعلانات مطابقة')).toBeNull();
    expect(fetchPublishedAnnouncements).toHaveBeenCalledTimes(1);
  });

  it('never calls the admin review endpoint from the student view', async () => {
    vi.mocked(fetchPublishedAnnouncements).mockResolvedValue([
      makeAnnouncement({ id: 1, title: 'مؤتمر السنوي', body: 'التسجيل مفتوح', kind: 'event' }),
    ]);

    render(
      <MemoryRouter>
        <StudentAnnouncements />
      </MemoryRouter>
    );
    expect(await screen.findByText('مؤتمر السنوي')).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(/ابحث في الإعلانات/), {
      target: { value: 'مؤتمر' },
    });

    expect(fetchReviewAnnouncements).not.toHaveBeenCalled();
    expect(fetchPublishedAnnouncements).toHaveBeenCalledTimes(1);
    expect(fetchMyAnnouncements).toHaveBeenCalledTimes(1);
  });
});
