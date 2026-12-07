import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useState } from 'react';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../src/services/reports', () => ({
  fetchReport: vi.fn(),
  fetchReportComments: vi.fn(),
  addReportComment: vi.fn(),
  submitReportRating: vi.fn(),
  updateReportStatus: vi.fn(),
  reportImageUrl: vi.fn((name) => `/uploads/${name}`),
}));

vi.mock('../src/services/bookings', () => ({
  fetchRooms: vi.fn(),
  fetchSlots: vi.fn(),
  createBooking: vi.fn(),
  buildEndOptions: vi.fn(() => []),
}));

import RoomBooking from '../src/pages/student/RoomBooking';
import AdminReportDetail from '../src/pages/admin/AdminReportDetail';
import StudentReportDetail from '../src/pages/student/StudentReportDetail';
import FilterPills from '../src/components/ui/FilterPills';
import Modal from '../src/components/ui/Modal';
import { fetchRooms } from '../src/services/bookings';
import { fetchReport, fetchReportComments } from '../src/services/reports';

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

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('A-16/S-6/A-17 textarea accessible names', () => {
  it('RoomBooking reason textarea has an accessible name', async () => {
    fetchRooms.mockResolvedValue([
      { id: 1, name: 'قاعة الاختبار', capacity: 40, features: '' },
    ]);

    render(
      <MemoryRouter>
        <RoomBooking />
      </MemoryRouter>
    );

    const box = await screen.findByRole('textbox', { name: 'سبب الحجز' });
    expect(box).toBeTruthy();
    expect(box.tagName).toBe('TEXTAREA');
  });

  it('AdminReportDetail comment textarea has an accessible name', async () => {
    fetchReport.mockResolvedValue(makeReport());
    fetchReportComments.mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/admin/reports/5']}>
        <Routes>
          <Route path="/admin/reports/:id" element={<AdminReportDetail />} />
        </Routes>
      </MemoryRouter>
    );

    const box = await screen.findByRole('textbox', { name: 'تعليق للطالب' });
    expect(box).toBeTruthy();
    expect(box.tagName).toBe('TEXTAREA');
  });

  it('StudentReportDetail comment textarea has an accessible name', async () => {
    fetchReport.mockResolvedValue(makeReport());
    fetchReportComments.mockResolvedValue([]);

    render(
      <MemoryRouter initialEntries={['/student/reports/5']}>
        <Routes>
          <Route path="/student/reports/:id" element={<StudentReportDetail />} />
        </Routes>
      </MemoryRouter>
    );

    const box = await screen.findByRole('textbox', { name: 'تعليقك على البلاغ' });
    expect(box).toBeTruthy();
    expect(box.tagName).toBe('TEXTAREA');
  });
});

describe('A-18 modal focus management', () => {
  function ModalHarness({ submitting = false, onClose }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          فتح النافذة
        </button>
        <Modal
          open={open}
          title="عنوان تجريبي"
          submitting={submitting}
          onClose={() => {
            if (onClose) onClose();
            setOpen(false);
          }}
        >
          <button type="button">زر أول</button>
          <button type="button">زر آخر</button>
        </Modal>
      </>
    );
  }

  async function openDialog() {
    fireEvent.click(screen.getByRole('button', { name: 'فتح النافذة' }));
    return await screen.findByRole('dialog');
  }

  it('moves focus into the dialog on open and traps Tab / Shift+Tab inside it', async () => {
    render(<ModalHarness />);
    const dialog = await openDialog();

    expect(document.activeElement).toBe(dialog);

    const closeButton = within(dialog).getByRole('button', { name: 'إغلاق' });
    const lastButton = within(dialog).getByRole('button', { name: 'زر آخر' });

    // Tab from the dialog container wraps to the first focusable inside
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeButton);

    // Shift+Tab from the first focusable wraps to the last one
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(lastButton);

    // Tab from the last focusable wraps back to the first one
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeButton);

    // Shift+Tab from the first focusable reaches the last again
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(lastButton);
  });

  it('restores focus to the trigger element when the dialog closes', async () => {
    render(<ModalHarness />);
    const trigger = screen.getByRole('button', { name: 'فتح النافذة' });
    trigger.focus();

    await openDialog();
    expect(document.activeElement).not.toBe(trigger);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('keeps Escape working and blocked while submitting (existing behavior)', async () => {
    const { rerender } = render(<ModalHarness />);
    await openDialog();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    rerender(<ModalHarness submitting />);
    await openDialog();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeTruthy();
  });
});

describe('A-19 modal effect churn', () => {
  function ModalHarness({ onClose }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          فتح النافذة
        </button>
        <Modal
          open={open}
          title="عنوان تجريبي"
          onClose={() => {
            if (onClose) onClose();
            setOpen(false);
          }}
        >
          <button type="button">محتوى</button>
        </Modal>
      </>
    );
  }

  let addEventListenerSpy;

  beforeEach(() => {
    addEventListenerSpy = vi.spyOn(window, 'addEventListener');
  });

  afterEach(() => {
    addEventListenerSpy.mockRestore();
  });

  function keydownAdds() {
    return addEventListenerSpy.mock.calls.filter((call) => call[0] === 'keydown').length;
  }

  it('registers the keydown listener once per open, not on every re-render', async () => {
    const onCloseA = vi.fn();
    const onCloseB = vi.fn();

    const { rerender } = render(<ModalHarness onClose={onCloseA} />);
    fireEvent.click(screen.getByRole('button', { name: 'فتح النافذة' }));
    await screen.findByRole('dialog');

    const addsAfterOpen = keydownAdds();
    expect(addsAfterOpen).toBe(1);

    rerender(<ModalHarness onClose={onCloseB} />);
    rerender(<ModalHarness onClose={onCloseB} />);

    expect(keydownAdds()).toBe(addsAfterOpen);
  });

  it('Escape always calls the latest onClose identity', async () => {
    const onCloseA = vi.fn();
    const onCloseB = vi.fn();

    const { rerender } = render(<ModalHarness onClose={onCloseA} />);
    fireEvent.click(screen.getByRole('button', { name: 'فتح النافذة' }));
    await screen.findByRole('dialog');

    rerender(<ModalHarness onClose={onCloseB} />);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCloseA).not.toHaveBeenCalled();
    expect(onCloseB).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('A-20 filter pills non-colour indicator', () => {
  it('marks the selected pill with aria-pressed and a visible check mark', () => {
    const onChange = vi.fn();
    render(
      <FilterPills options={['الكل', 'جديد', 'مغلق']} value="جديد" onChange={onChange} />
    );

    const selected = screen.getByRole('button', { name: 'جديد' });
    const unselected = screen.getByRole('button', { name: 'الكل' });
    const other = screen.getByRole('button', { name: 'مغلق' });

    expect(selected.getAttribute('aria-pressed')).toBe('true');
    expect(unselected.getAttribute('aria-pressed')).toBe('false');
    expect(other.getAttribute('aria-pressed')).toBe('false');

    // non-colour cue: only the selected pill carries the check mark
    expect(selected.querySelector('svg')).toBeTruthy();
    expect(unselected.querySelector('svg')).toBeNull();
    expect(other.querySelector('svg')).toBeNull();
  });

  it('keeps click behaviour and disabled pills unchanged', () => {
    const onChange = vi.fn();
    render(
      <FilterPills
        options={['الكل', 'متاح', 'محجوز']}
        value="الكل"
        onChange={onChange}
        disabledOptions={['محجوز']}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'متاح' }));
    expect(onChange).toHaveBeenCalledWith('متاح');

    const disabled = screen.getByRole('button', { name: 'محجوز' });
    expect(disabled.disabled).toBe(true);
    fireEvent.click(disabled);
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
