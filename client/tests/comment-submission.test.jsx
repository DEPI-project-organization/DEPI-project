import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../src/services/reports', () => ({
  fetchReport: vi.fn(),
  fetchReportComments: vi.fn(),
  addReportComment: vi.fn(),
  submitReportRating: vi.fn(),
  updateReportStatus: vi.fn(),
  reportImageUrl: vi.fn((name) => `/uploads/${name}`),
}));

import StudentReportDetail from '../src/pages/student/StudentReportDetail';
import AdminReportDetail from '../src/pages/admin/AdminReportDetail';
import { ToastProvider } from '../src/components/ui/Toast';
import {
  fetchReport,
  fetchReportComments,
  addReportComment,
} from '../src/services/reports';

const NETWORK_MSG = 'تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى';
const STUDENT_SUCCESS = 'تم إرسال تعليقك بنجاح';
const ADMIN_SUCCESS = 'تم إرسال التعليق للطالب';
const STUDENT_BOX = 'تعليقك على البلاغ';
const ADMIN_BOX = 'تعليق للطالب';
const SUBMIT_LABEL = 'إرسال التعليق';

function makeReport(overrides = {}) {
  return {
    id: 5,
    userId: 1,
    studentName: 'طالب الاختبار',
    type: 'electricity',
    location: 'المختبر',
    description: 'وصف البلاغ للاختبار',
    imageUrl: null,
    status: 'new',
    rejectReason: null,
    createdAt: '2026-11-01T10:00:00.000Z',
    rating: null,
    ...overrides,
  };
}

function makeComment(overrides = {}) {
  return {
    id: 101,
    userId: 1,
    userName: 'طالب الاختبار',
    userRole: 'student',
    isAdmin: false,
    text: 'تعليق الاختبار',
    createdAt: '2026-11-02T10:00:00.000Z',
    ...overrides,
  };
}

async function renderStudent() {
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/student/reports/5']}>
        <Routes>
          <Route path="/student/reports/:id" element={<StudentReportDetail />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
  return screen.findByRole('textbox', { name: STUDENT_BOX });
}

async function renderAdmin() {
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/admin/reports/5']}>
        <Routes>
          <Route path="/admin/reports/:id" element={<AdminReportDetail />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
  return screen.findByRole('textbox', { name: ADMIN_BOX });
}

function typeInto(box, text) {
  fireEvent.change(box, { target: { value: text } });
}

function submitComment() {
  fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('S-3 student comment submission', () => {
  it('renders the returned POST comment immediately without a follow-up GET', async () => {
    fetchReport.mockResolvedValue(makeReport());
    fetchReportComments.mockResolvedValue([]);
    addReportComment.mockResolvedValue(makeComment({ text: 'تعليق الطالب الجديد' }));

    const box = await renderStudent();
    typeInto(box, 'تعليق الطالب الجديد');
    submitComment();

    expect(await screen.findByText('تعليق الطالب الجديد')).toBeTruthy();
    expect(addReportComment).toHaveBeenCalledWith(5, 'تعليق الطالب الجديد');
    expect(fetchReportComments).toHaveBeenCalledTimes(1);
  });

  it('clears the input and shows success only after the POST resolves', async () => {
    fetchReport.mockResolvedValue(makeReport());
    fetchReportComments.mockResolvedValue([]);
    let resolvePost;
    addReportComment.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        })
    );

    const box = await renderStudent();
    typeInto(box, 'تعليق مؤجل');
    submitComment();

    expect(box.value).toBe('تعليق مؤجل');
    expect(screen.queryByText(STUDENT_SUCCESS)).toBeNull();

    await act(async () => {
      resolvePost(makeComment({ text: 'تعليق مؤجل' }));
    });

    expect(box.value).toBe('');
    expect(screen.getByText(STUDENT_SUCCESS)).toBeTruthy();
    expect(await screen.findByText('تعليق مؤجل')).toBeTruthy();
  });

  it('keeps the input and shows an error when the POST fails', async () => {
    fetchReport.mockResolvedValue(makeReport());
    fetchReportComments.mockResolvedValue([]);
    addReportComment.mockRejectedValue(new Error('network down'));

    const box = await renderStudent();
    typeInto(box, 'تعليق يفشل');
    submitComment();

    expect(await screen.findByText(NETWORK_MSG)).toBeTruthy();
    expect(box.value).toBe('تعليق يفشل');
    expect(screen.queryByText(STUDENT_SUCCESS)).toBeNull();
    expect(screen.queryByText('تعليقاتك')).toBeNull();
    expect(fetchReportComments).toHaveBeenCalledTimes(1);
  });

  it('shows a newly submitted comment when the initial comments GET failed, clearing the stale error', async () => {
    fetchReport.mockResolvedValue(makeReport());
    fetchReportComments.mockRejectedValue(new Error('offline'));
    addReportComment.mockResolvedValue(makeComment({ text: 'تعليق بعد الخطأ' }));

    const box = await renderStudent();
    expect(await screen.findByText(NETWORK_MSG)).toBeTruthy();

    typeInto(box, 'تعليق بعد الخطأ');
    submitComment();

    expect(await screen.findByText('تعليق بعد الخطأ')).toBeTruthy();
    expect(screen.queryByText(NETWORK_MSG)).toBeNull();
    expect(fetchReportComments).toHaveBeenCalledTimes(1);
  });

  it('keeps a stale in-flight comments GET from overwriting the list after a successful POST', async () => {
    fetchReport.mockResolvedValue(makeReport());
    let resolveComments;
    fetchReportComments.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveComments = resolve;
        })
    );
    addReportComment.mockResolvedValue(makeComment({ text: 'تعليق حديث' }));

    const box = await renderStudent();
    typeInto(box, 'تعليق حديث');
    submitComment();

    expect(await screen.findByText('تعليق حديث')).toBeTruthy();

    await act(async () => {
      resolveComments([]);
    });

    expect(screen.getByText('تعليق حديث')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('does not duplicate comments across successive submissions', async () => {
    fetchReport.mockResolvedValue(makeReport());
    fetchReportComments.mockResolvedValue([]);
    addReportComment
      .mockResolvedValueOnce(makeComment({ id: 101, text: 'التعليق الأول' }))
      .mockResolvedValueOnce(makeComment({ id: 102, text: 'التعليق الثاني' }));

    const box = await renderStudent();

    typeInto(box, 'التعليق الأول');
    submitComment();
    await screen.findByText('التعليق الأول');

    typeInto(box, 'التعليق الثاني');
    submitComment();
    await screen.findByText('التعليق الثاني');

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getAllByText('التعليق الأول')).toHaveLength(1);
    expect(screen.getAllByText('التعليق الثاني')).toHaveLength(1);
  });

  it('does not re-add a comment when the API returns an id already in the list', async () => {
    fetchReport.mockResolvedValue(makeReport());
    fetchReportComments.mockResolvedValue([]);
    addReportComment.mockResolvedValue(makeComment({ id: 101, text: 'نفس التعليق' }));

    const box = await renderStudent();

    typeInto(box, 'نفس التعليق');
    submitComment();
    await screen.findByText('نفس التعليق');

    typeInto(box, 'محاولة أخرى');
    submitComment();

    await vi.waitFor(() => expect(box.value).toBe(''));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getAllByText('نفس التعليق')).toHaveLength(1);
  });
});

describe('S-3 admin comment submission', () => {
  it('renders the returned POST comment and success message without a follow-up GET', async () => {
    fetchReport.mockResolvedValue(makeReport());
    fetchReportComments.mockResolvedValue([]);
    addReportComment.mockResolvedValue(
      makeComment({
        id: 201,
        userId: 99,
        userName: 'مدير الاختبار',
        userRole: 'admin',
        isAdmin: true,
        text: 'رد الإدارة',
      })
    );

    const box = await renderAdmin();
    typeInto(box, 'رد الإدارة');
    submitComment();

    expect(await screen.findByText('رد الإدارة')).toBeTruthy();
    expect(screen.getByText(ADMIN_SUCCESS)).toBeTruthy();
    expect(box.value).toBe('');
    expect(addReportComment).toHaveBeenCalledWith(5, 'رد الإدارة');
    expect(fetchReportComments).toHaveBeenCalledTimes(1);
  });

  it('keeps the input and shows an error when the POST fails', async () => {
    fetchReport.mockResolvedValue(makeReport());
    fetchReportComments.mockResolvedValue([]);
    addReportComment.mockRejectedValue(new Error('network down'));

    const box = await renderAdmin();
    typeInto(box, 'تعليق يفشل');
    submitComment();

    expect(await screen.findByText(NETWORK_MSG)).toBeTruthy();
    expect(box.value).toBe('تعليق يفشل');
    expect(screen.queryByText(ADMIN_SUCCESS)).toBeNull();
    expect(fetchReportComments).toHaveBeenCalledTimes(1);
  });

  it('recovers from a failed comments GET: the new comment appears and the stale error disappears', async () => {
    fetchReport.mockResolvedValue(makeReport());
    fetchReportComments.mockRejectedValue(new Error('offline'));
    addReportComment.mockResolvedValue(makeComment({ text: 'تعليق بعد الخطأ' }));

    const box = await renderAdmin();
    expect(await screen.findByText(NETWORK_MSG)).toBeTruthy();

    typeInto(box, 'تعليق بعد الخطأ');
    submitComment();

    expect(await screen.findByText('تعليق بعد الخطأ')).toBeTruthy();
    expect(screen.queryByText(NETWORK_MSG)).toBeNull();
    expect(fetchReportComments).toHaveBeenCalledTimes(1);
  });
});
