import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../src/services/reports', () => ({
  createReport: vi.fn(),
  fetchReports: vi.fn(),
  fetchReportComments: vi.fn(),
}));

import MyReports from '../src/pages/student/MyReports';
import CreateReport from '../src/pages/student/CreateReport';
import { ToastProvider } from '../src/components/ui/Toast';
import { createReport, fetchReports, fetchReportComments } from '../src/services/reports';

const ADD_BUTTON = 'إضافة بلاغ جديد';
const BACK_LINK = 'العودة إلى بلاغاتي';
const CREATE_HEADING = 'إنشاء بلاغ عطل';
const LIST_HEADING = 'بلاغاتي';
const SUBMIT_LABEL = 'إرسال البلاغ';
const SUCCESS_MSG = 'تم إرسال البلاغ بنجاح وسيتم مراجعته قريباً';
const LOCATION_PLACEHOLDER = 'المبنى A - قاعة 3';
const DESCRIPTION_LABEL = 'وصف المشكلة';
const OTHER_PILL = 'أخرى';
const OTHER_LABEL = 'نص العطل الآخر';

function makeReport(overrides = {}) {
  return {
    id: 1,
    userId: 1,
    studentName: 'طالب الاختبار',
    type: 'electricity',
    location: 'المختبر',
    description: 'وصف البلاغ',
    otherText: null,
    imageUrl: null,
    status: 'new',
    rejectReason: null,
    createdAt: '2026-11-01T10:00:00.000Z',
    rating: null,
    ...overrides,
  };
}

function renderFlow(initialPath = '/student/reports') {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/student/reports" element={<MyReports />} />
          <Route path="/student/reports/new" element={<CreateReport />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
}

function makeImageFile(name = 'fault.jpg', type = 'image/jpeg') {
  return new File(['fake-image-bytes'], name, { type });
}

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
  globalThis.URL.revokeObjectURL = vi.fn();
  fetchReportComments.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
});

describe('MyReports: زر إضافة بلاغ جديد والرجوع', () => {
  it('R1: زر "إضافة بلاغ جديد" موجود في بلاغاتي وينقل لصفحة الإنشاء', async () => {
    fetchReports.mockResolvedValue({ reports: [makeReport()], total: 1 });

    renderFlow('/student/reports');

    expect(await screen.findByRole('heading', { name: LIST_HEADING })).toBeTruthy();

    const addButton = screen.getByRole('link', { name: ADD_BUTTON });
    expect(addButton.getAttribute('href')).toBe('/student/reports/new');

    fireEvent.click(addButton);

    expect(await screen.findByRole('heading', { name: CREATE_HEADING })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: LIST_HEADING })).toBeNull();
  });

  it('R2: زر الرجوع في صفحة الإنشاء يعيد لصفحة بلاغاتي', async () => {
    fetchReports.mockResolvedValue({ reports: [], total: 0 });

    renderFlow('/student/reports/new');

    expect(await screen.findByRole('heading', { name: CREATE_HEADING })).toBeTruthy();

    const backButton = screen.getByRole('link', { name: BACK_LINK });
    expect(backButton.getAttribute('href')).toBe('/student/reports');

    fireEvent.click(backButton);

    expect(await screen.findByRole('heading', { name: LIST_HEADING })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: CREATE_HEADING })).toBeNull();
  });
});

describe('MyReports: تحديث تلقائي بعد إنشاء بلاغ', () => {
  it('R3: البلاغ الجديد يظهر في القائمة بعد الإنشاء بدون أي ريفريش يدوي', async () => {
    const existing = makeReport({ id: 1, location: 'قاعة 101' });
    let list = [existing];

    fetchReports.mockImplementation(async () => ({ reports: list, total: list.length }));
    createReport.mockImplementation(async () => {
      const created = makeReport({
        id: 99,
        location: 'المبنى Z - قاعة 7',
        type: 'other',
        otherText: 'سخان مياه',
      });
      list = [created, ...list];
      return created;
    });

    renderFlow('/student/reports/new');

    expect(await screen.findByRole('heading', { name: CREATE_HEADING })).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(LOCATION_PLACEHOLDER), {
      target: { value: 'المبنى Z - قاعة 7' },
    });
    fireEvent.change(screen.getByLabelText(DESCRIPTION_LABEL), {
      target: { value: 'وصف كافٍ للاختبار' },
    });
    const fileInput = document.querySelector('input[type="file"]');
    fireEvent.change(fileInput, { target: { files: [makeImageFile()] } });

    fireEvent.click(screen.getByRole('button', { name: OTHER_PILL }));
    fireEvent.change(screen.getByLabelText(OTHER_LABEL), {
      target: { value: 'سخان مياه' },
    });

    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    expect(await screen.findByText(SUCCESS_MSG, {}, { timeout: 3000 })).toBeTruthy();

    const newRow = await screen.findByText('أخرى - المبنى Z - قاعة 7', {}, { timeout: 4000 });
    expect(newRow).toBeTruthy();

    expect(screen.getByText('كهرباء - قاعة 101')).toBeTruthy();

    expect(createReport).toHaveBeenCalledTimes(1);
    expect(fetchReports).toHaveBeenCalled();
    expect(fetchReports.mock.calls.at(-1)[0]).toEqual({ signal: expect.any(AbortSignal) });
  });

  it('R4: الرجوع لبلاغاتي بعد إنشاء بلاغ يعيد جلب القائمة من جديد', async () => {
    fetchReports.mockResolvedValue({ reports: [makeReport()], total: 1 });

    renderFlow('/student/reports');

    await screen.findByRole('heading', { name: LIST_HEADING });
    expect(fetchReports).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('link', { name: ADD_BUTTON }));
    await screen.findByRole('heading', { name: CREATE_HEADING });
    expect(fetchReports).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('link', { name: BACK_LINK }));
    await screen.findByRole('heading', { name: LIST_HEADING });

    expect(fetchReports).toHaveBeenCalledTimes(2);
  });
});
