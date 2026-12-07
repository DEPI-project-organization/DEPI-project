import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  render as baseRender,
  screen,
  cleanup,
  fireEvent,
  act,
  within,
} from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const { alertSpy } = vi.hoisted(() => ({ alertSpy: vi.fn() }));

vi.mock('../src/components/ui/Alert', () => ({
  default: (props) => {
    alertSpy(props);
    if (!props.children) return null;
    return <div role="alert">{props.children}</div>;
  },
}));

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
  fetchAnnouncementStats: vi.fn(),
  approveAnnouncement: vi.fn(),
  rejectAnnouncement: vi.fn(),
  createOfficialAnnouncement: vi.fn(),
  createStudentAnnouncement: vi.fn(),
}));

import AdminReports from '../src/pages/admin/AdminReports';
import AdminBookings from '../src/pages/admin/AdminBookings';
import AdminAnnouncements from '../src/pages/admin/AdminAnnouncements';
import CreateOfficialAnnouncement from '../src/pages/admin/CreateOfficialAnnouncement';
import CreateStudentAnnouncement from '../src/pages/student/CreateStudentAnnouncement';
import StudentAnnouncements from '../src/pages/student/StudentAnnouncements';
import * as statuses from '../src/constants/statuses';
import { fetchReports } from '../src/services/reports';
import { fetchBookings } from '../src/services/bookings';
import {
  fetchReviewAnnouncements,
  fetchPublishedAnnouncements,
  fetchMyAnnouncements,
  approveAnnouncement,
  createOfficialAnnouncement,
  createStudentAnnouncement,
} from '../src/services/announcements';
import { ToastProvider } from '../src/components/ui/Toast';

function renderWithToasts(ui) {
  return baseRender(<ToastProvider>{ui}</ToastProvider>);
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

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchReports).mockResolvedValue({ reports: [makeReport()], total: 1 });
  vi.mocked(fetchBookings).mockResolvedValue([]);
  vi.mocked(fetchReviewAnnouncements).mockResolvedValue([]);
  vi.mocked(fetchPublishedAnnouncements).mockResolvedValue([]);
  vi.mocked(fetchMyAnnouncements).mockResolvedValue([]);
  vi.mocked(approveAnnouncement).mockResolvedValue({});
  vi.mocked(createOfficialAnnouncement).mockResolvedValue({ id: 1 });
  vi.mocked(createStudentAnnouncement).mockResolvedValue({ id: 2 });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('A-21 AdminReports count label uses the server-reported total', () => {
  it('shows the server total even when fewer rows are returned', async () => {
    vi.mocked(fetchReports).mockResolvedValue({ reports: [makeReport()], total: 5 });

    renderWithToasts(
      <MemoryRouter>
        <AdminReports />
      </MemoryRouter>
    );

    expect(await screen.findByText('5 بلاغات')).toBeTruthy();
    expect(screen.queryByText('بلاغ واحد')).toBeNull();
  });

  it('shows the empty count when the server reports zero matches', async () => {
    vi.mocked(fetchReports).mockResolvedValue({ reports: [], total: 0 });

    renderWithToasts(
      <MemoryRouter>
        <AdminReports />
      </MemoryRouter>
    );

    expect(await screen.findByText('لا توجد بلاغات')).toBeTruthy();
  });
});

describe('A-22 deep links to a specific announcement under review', () => {
  it('AdminBookings pending announcements link to the announcement deep link', async () => {
    vi.mocked(fetchReviewAnnouncements).mockResolvedValue([
      makeAnnouncement({ id: 7, title: 'إعلان بانتظار المراجعة' }),
    ]);

    renderWithToasts(
      <MemoryRouter>
        <AdminBookings />
      </MemoryRouter>
    );

    const link = await screen.findByRole('link', { name: /إعلان بانتظار المراجعة/ });
    expect(link.getAttribute('href')).toBe('/admin/announcements?id=7');
  });

  it('AdminAnnouncements rows are links and the deep-linked row is highlighted', async () => {
    vi.mocked(fetchReviewAnnouncements).mockResolvedValue([
      makeAnnouncement({ id: 7, title: 'إعلان أول' }),
      makeAnnouncement({ id: 9, title: 'إعلان ثانٍ' }),
    ]);

    renderWithToasts(
      <MemoryRouter initialEntries={['/admin/announcements?id=9']}>
        <AdminAnnouncements />
      </MemoryRouter>
    );

    const link = await screen.findByRole('link', { name: /إعلان ثانٍ/ });
    expect(link.getAttribute('href')).toBe('/admin/announcements?id=9');

    const highlighted = document.querySelector('[data-announcement-id="9"]');
    expect(highlighted).toBeTruthy();
    expect(highlighted.className).toContain('ring-primary');

    const other = document.querySelector('[data-announcement-id="7"]');
    expect(other).toBeTruthy();
    expect(other.className).not.toContain('ring-primary');
  });
});

describe('A-24 unified approved wording after publishing', () => {
  it('confirms inside a modal (no window.confirm) then reports success with the منشور wording', async () => {
    vi.mocked(fetchReviewAnnouncements).mockResolvedValue([
      makeAnnouncement({ id: 3, title: 'إعلان للمراجعة' }),
    ]);

    renderWithToasts(
      <MemoryRouter>
        <AdminAnnouncements />
      </MemoryRouter>
    );

    const confirmSpy = vi.spyOn(window, 'confirm');
    fireEvent.click(await screen.findByRole('button', { name: 'قبول' }));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('هل أنت متأكد من الموافقة على هذا الإعلان ونشره؟')
    ).toBeTruthy();
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(approveAnnouncement).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'نشر الإعلان' }));

    expect(await screen.findByText('تم نشر الإعلان.')).toBeTruthy();
    expect(screen.queryByText(/تمت الموافقة على الإعلان/)).toBeNull();
    expect(approveAnnouncement).toHaveBeenCalledWith(3);
    expect(statuses.ANNOUNCEMENT_REVIEW_STATUSES.approved.label).toBe('منشور');
  });
});

describe('A-26 success alert only mounts when there is a message', () => {
  it('official create page mounts no Alert before submit', async () => {
    renderWithToasts(
      <MemoryRouter initialEntries={['/admin/announcements/new']}>
        <Routes>
          <Route path="/admin/announcements/new" element={<CreateOfficialAnnouncement />} />
          <Route path="/admin/announcements" element={<AdminAnnouncements />} />
        </Routes>
      </MemoryRouter>
    );
    await act(async () => {});

    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('student create page mounts no Alert before submit', async () => {
    renderWithToasts(
      <MemoryRouter initialEntries={['/student/announcements/new']}>
        <Routes>
          <Route path="/student/announcements/new" element={<CreateStudentAnnouncement />} />
          <Route path="/student/announcements" element={<StudentAnnouncements />} />
        </Routes>
      </MemoryRouter>
    );
    await act(async () => {});

    expect(alertSpy).not.toHaveBeenCalled();
  });
});

describe('A-27 automatic navigation after publishing an official announcement', () => {
  function renderOfficial() {
    return renderWithToasts(
      <MemoryRouter initialEntries={['/admin/announcements/new']}>
        <Routes>
          <Route path="/admin/announcements/new" element={<CreateOfficialAnnouncement />} />
          <Route path="/admin/announcements" element={<AdminAnnouncements />} />
        </Routes>
      </MemoryRouter>
    );
  }

  async function submitOfficialForm() {
    fireEvent.change(screen.getByLabelText('عنوان الإعلان'), {
      target: { value: 'عنوان جديد' },
    });
    fireEvent.change(screen.getByLabelText('نص الإعلان'), {
      target: { value: 'نص الإعلان الكافي' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'نشر الإعلان' }));
  }

  it('navigates to the announcements list only after the API succeeds, preserving the success message', async () => {
    renderOfficial();
    await submitOfficialForm();

    expect(await screen.findByText('مراجعة الإعلانات')).toBeTruthy();
    expect(await screen.findByText('تم نشر الإعلان الرسمي بنجاح.')).toBeTruthy();
    expect(createOfficialAnnouncement).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'نشر الإعلان' })).toBeNull();
  });

  it('stays on the form and shows the error when publishing fails', async () => {
    vi.mocked(createOfficialAnnouncement).mockRejectedValue(new Error('network down'));
    renderOfficial();
    await submitOfficialForm();

    expect(
      await screen.findByText('تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى')
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'نشر الإعلان' })).toBeTruthy();
    expect(screen.queryByText('مراجعة الإعلانات')).toBeNull();
    expect(screen.queryByText('تم نشر الإعلان الرسمي بنجاح.')).toBeNull();
  });
});

describe('A-27 automatic navigation after submitting a student announcement', () => {
  function renderStudent() {
    return renderWithToasts(
      <MemoryRouter initialEntries={['/student/announcements/new']}>
        <Routes>
          <Route path="/student/announcements/new" element={<CreateStudentAnnouncement />} />
          <Route path="/student/announcements" element={<StudentAnnouncements />} />
        </Routes>
      </MemoryRouter>
    );
  }

  async function submitStudentForm() {
    fireEvent.change(screen.getByLabelText('عنوان الإعلان'), {
      target: { value: 'عنوان جديد' },
    });
    fireEvent.change(screen.getByLabelText('نص الإعلان'), {
      target: { value: 'نص الإعلان الكافي' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'إرسال الإعلان' }));
  }

  it('navigates to the announcements list only after the API succeeds, preserving the success message', async () => {
    renderStudent();
    await submitStudentForm();

    expect(await screen.findByText('لوحة الإعلانات')).toBeTruthy();
    expect(await screen.findByText('تم إرسال الإعلان بنجاح، وسيظهر بعد المراجعة.')).toBeTruthy();
    expect(createStudentAnnouncement).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'إرسال الإعلان' })).toBeNull();
  });

  it('stays on the form and shows the error when submitting fails', async () => {
    vi.mocked(createStudentAnnouncement).mockRejectedValue(new Error('network down'));
    renderStudent();
    await submitStudentForm();

    expect(
      await screen.findByText('تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى')
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'إرسال الإعلان' })).toBeTruthy();
    expect(screen.queryByText('لوحة الإعلانات')).toBeNull();
    expect(screen.queryByText('تم إرسال الإعلان بنجاح، وسيظهر بعد المراجعة.')).toBeNull();
  });
});

describe('A-28 dead constants removed from statuses.js', () => {
  it('drops BOOKING_HOURS and REPORT_STATUSES.inProgress while keeping live keys', () => {
    expect(statuses).not.toHaveProperty('BOOKING_HOURS');
    expect(statuses.REPORT_STATUSES).not.toHaveProperty('inProgress');
    expect(statuses.REPORT_STATUSES).toHaveProperty('in_progress');
    expect(statuses.REPORT_STATUSES).toHaveProperty('new');
  });
});
