import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../src/services/reports', () => ({
  fetchReport: vi.fn(),
  fetchReportComments: vi.fn(),
  addReportComment: vi.fn(),
  submitReportRating: vi.fn(),
  updateReportStatus: vi.fn(),
  reportImageUrl: vi.fn((name) => `/uploads/${name}`),
}));

import AdminReportDetail from '../src/pages/admin/AdminReportDetail';
import { fetchReport, fetchReportComments } from '../src/services/reports';

const OTHER_TEXT = 'سخان مياه بالدور الثاني';

function makeReport(overrides = {}) {
  return {
    id: 7,
    userId: 1,
    studentName: 'طالب الاختبار',
    type: 'electricity',
    location: 'المختبر',
    description: 'وصف البلاغ للاختبار',
    otherText: null,
    imageUrl: null,
    status: 'new',
    rejectReason: null,
    createdAt: '2026-11-01T10:00:00.000Z',
    rating: null,
    ...overrides,
  };
}

async function renderDetail(report) {
  fetchReport.mockResolvedValue(report);
  fetchReportComments.mockResolvedValue([]);

  render(
    <MemoryRouter initialEntries={['/admin/reports/7']}>
      <Routes>
        <Route path="/admin/reports/:id" element={<AdminReportDetail />} />
      </Routes>
    </MemoryRouter>
  );

  return screen.findByRole('textbox', { name: 'تعليق للطالب' });
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('AdminReportDetail: عرض نص العطل الآخر', () => {
  it('A1: يعرض نص العطل الآخر عندما يكون موجوداً بنفس ستايل باقي الحقول', async () => {
    await renderDetail(makeReport({ type: 'other', otherText: OTHER_TEXT }));

    const line = await screen.findByText(`نص العطل الآخر: ${OTHER_TEXT}`);
    expect(line.tagName).toBe('P');
    expect(screen.getByText('النوع: أخرى')).toBeTruthy();
    expect(screen.getByText('المكان: المختبر')).toBeTruthy();
  });

  it('A2: لا يعرض سطر النص عندما لا يكون الحقل موجوداً', async () => {
    await renderDetail(makeReport({ type: 'ac', otherText: null }));

    await screen.findByText('النوع: تكييف');
    expect(screen.queryByText(/نص العطل الآخر/)).toBeNull();
  });
});
