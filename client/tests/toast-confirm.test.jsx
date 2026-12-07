import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useState } from 'react';
import { render, screen, cleanup, fireEvent, act, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../src/services/bookings', () => ({
  fetchBookings: vi.fn(),
  cancelBooking: vi.fn(),
  approveBooking: vi.fn(),
  rejectBooking: vi.fn(),
}));

vi.mock('../src/services/announcements', () => ({
  fetchReviewAnnouncements: vi.fn(),
  approveAnnouncement: vi.fn(),
  rejectAnnouncement: vi.fn(),
  createOfficialAnnouncement: vi.fn(),
}));

import AdminBookings from '../src/pages/admin/AdminBookings';
import AdminAnnouncements from '../src/pages/admin/AdminAnnouncements';
import ConfirmModal from '../src/components/ui/ConfirmModal';
import { ToastProvider } from '../src/components/ui/Toast';
import { useToast } from '../src/components/ui/toast-context';
import { fetchBookings, approveBooking } from '../src/services/bookings';
import {
  fetchReviewAnnouncements,
  approveAnnouncement,
} from '../src/services/announcements';

const SUCCESS_TOAST = 'تم الحفظ بنجاح';

function ToastHarness({ tone = 'success', message = SUCCESS_TOAST }) {
  const toast = useToast();
  return (
    <button type="button" onClick={() => toast[tone](message)}>
      إظهار التنبيه
    </button>
  );
}

function makeBooking(overrides = {}) {
  return {
    id: 5,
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
    id: 7,
    userId: 10,
    userName: 'طالب الاختبار',
    kind: 'event',
    title: 'إعلان للمراجعة',
    body: 'نص الإعلان',
    contact: null,
    status: 'pending',
    rejectReason: null,
    createdAt: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

function ConfirmHarness({ submitting = false, onConfirm, onCancel }) {
  const [open, setOpen] = useState(true);

  return (
    <ConfirmModal
      open={open}
      title="تأكيد قبول الحجز"
      message="هل أنت متأكد من قبول هذا الحجز؟"
      confirmLabel="تأكيد القبول"
      cancelLabel="تراجع"
      submitting={submitting}
      onConfirm={onConfirm}
      onCancel={() => {
        if (onCancel) onCancel();
        setOpen(false);
      }}
    />
  );
}

function renderConfirm(props = {}) {
  const handlers = { onConfirm: vi.fn(), onCancel: vi.fn(), ...props };
  render(<ConfirmHarness {...handlers} />);
  return handlers;
}

function renderAdminBookings() {
  return render(
    <ToastProvider>
      <MemoryRouter>
        <AdminBookings />
      </MemoryRouter>
    </ToastProvider>
  );
}

function renderAdminAnnouncements() {
  return render(
    <ToastProvider>
      <MemoryRouter>
        <AdminAnnouncements />
      </MemoryRouter>
    </ToastProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchBookings.mockResolvedValue([makeBooking()]);
  approveBooking.mockResolvedValue({});
  fetchReviewAnnouncements.mockResolvedValue([makeAnnouncement()]);
  approveAnnouncement.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Toast component', () => {
  it('T-1: a success toast is announced with role=status and the theme colors', async () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'إظهار التنبيه' }));

    const status = await screen.findByRole('status');
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent).toContain(SUCCESS_TOAST);
    expect(status.className).toContain('bg-success-bg');
    expect(status.className).toContain('text-success-text');
  });

  it('T-2: the toast hides itself automatically after the duration', () => {
    vi.useFakeTimers();

    render(
      <ToastProvider duration={2000}>
        <ToastHarness />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'إظهار التنبيه' }));
    expect(screen.getByRole('status')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('T-3: the close button dismisses the toast early', async () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'إظهار التنبيه' }));
    expect(await screen.findByRole('status')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'إغلاق التنبيه' }));

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('T-4: error toasts use the danger theme colors', async () => {
    render(
      <ToastProvider>
        <ToastHarness tone="error" />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'إظهار التنبيه' }));

    const status = await screen.findByRole('status');
    expect(status.className).toContain('bg-danger-bg');
    expect(status.className).toContain('text-danger-text');
  });

  it('T-5: calling useToast without a provider is a silent no-op', () => {
    render(<ToastHarness />);

    fireEvent.click(screen.getByRole('button', { name: 'إظهار التنبيه' }));

    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('ConfirmModal component', () => {
  it('C-1: shows the title, the message and focuses the confirm button', () => {
    renderConfirm();

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('تأكيد قبول الحجز')).toBeTruthy();
    expect(within(dialog).getByText('هل أنت متأكد من قبول هذا الحجز؟')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'تأكيد القبول' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'تراجع' })).toBeTruthy();

    expect(document.activeElement).toBe(
      within(dialog).getByRole('button', { name: 'تأكيد القبول' })
    );
  });

  it('C-2: the confirm button calls onConfirm and the cancel button calls onCancel', () => {
    const { onConfirm, onCancel } = renderConfirm();

    fireEvent.click(screen.getByRole('button', { name: 'تأكيد القبول' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'تراجع' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('C-3: Escape closes the dialog without confirming', () => {
    const { onConfirm, onCancel } = renderConfirm();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('C-4: clicking the backdrop closes the dialog without confirming', () => {
    const { onConfirm, onCancel } = renderConfirm();

    const dialog = screen.getByRole('dialog');
    const backdrop = dialog.querySelector('[aria-hidden="true"]');
    expect(backdrop).toBeTruthy();

    fireEvent.click(backdrop);

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('C-5: while submitting, Escape is blocked and both buttons are disabled', () => {
    const { onConfirm, onCancel } = renderConfirm({ submitting: true });

    const confirmButton = screen.getByRole('button', { name: 'جارٍ التنفيذ...' });
    expect(confirmButton.disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'تراجع' }).disabled).toBe(true);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeTruthy();
  });
});

describe('AdminBookings approval confirmation', () => {
  it('opens the dialog without any request and never touches window.confirm', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm');
    renderAdminBookings();

    fireEvent.click(await screen.findByRole('button', { name: 'قبول' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('هل أنت متأكد من قبول هذا الحجز؟')).toBeTruthy();

    expect(approveBooking).not.toHaveBeenCalled();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('cancelling the dialog sends no request', async () => {
    renderAdminBookings();

    fireEvent.click(await screen.findByRole('button', { name: 'قبول' }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'تراجع' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(approveBooking).not.toHaveBeenCalled();
  });

  it('confirms once, closes the dialog and reports success as a toast', async () => {
    renderAdminBookings();

    fireEvent.click(await screen.findByRole('button', { name: 'قبول' }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'تأكيد القبول' }));

    const toastText = await screen.findByText('تم قبول طلب الحجز.');
    expect(approveBooking).toHaveBeenCalledTimes(1);
    expect(approveBooking).toHaveBeenCalledWith(5);
    expect(screen.queryByRole('dialog')).toBeNull();

    const toast = toastText.closest('[role="status"]');
    expect(toast.getAttribute('aria-live')).toBe('polite');
    expect(toast.className).toContain('bg-success-bg');
  });
});

describe('AdminAnnouncements publishing confirmation', () => {
  it('opens the dialog without any request and never touches window.confirm', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm');
    renderAdminAnnouncements();

    fireEvent.click(await screen.findByRole('button', { name: 'قبول' }));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('هل أنت متأكد من الموافقة على هذا الإعلان ونشره؟')
    ).toBeTruthy();

    expect(approveAnnouncement).not.toHaveBeenCalled();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('cancelling the dialog publishes nothing', async () => {
    renderAdminAnnouncements();

    fireEvent.click(await screen.findByRole('button', { name: 'قبول' }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'تراجع' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(approveAnnouncement).not.toHaveBeenCalled();
  });

  it('confirms once, closes the dialog and reports success as a toast', async () => {
    renderAdminAnnouncements();

    fireEvent.click(await screen.findByRole('button', { name: 'قبول' }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.click(within(dialog).getByRole('button', { name: 'نشر الإعلان' }));

    const toastText = await screen.findByText('تم نشر الإعلان.');
    expect(approveAnnouncement).toHaveBeenCalledTimes(1);
    expect(approveAnnouncement).toHaveBeenCalledWith(7);
    expect(screen.queryByRole('dialog')).toBeNull();

    const toast = toastText.closest('[role="status"]');
    expect(toast.getAttribute('aria-live')).toBe('polite');
    expect(toast.className).toContain('bg-success-bg');
  });
});
