import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import MyBookings from '../src/pages/student/MyBookings';
import { ToastProvider } from '../src/components/ui/Toast';

vi.mock('../src/services/bookings', () => ({
  fetchBookings: vi.fn(),
  cancelBooking: vi.fn(),
  approveBooking: vi.fn(),
  rejectBooking: vi.fn(),
}));

import { fetchBookings, cancelBooking } from '../src/services/bookings';

afterEach(() => {
  cleanup();
});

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

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function renderPage() {
  return render(
    <ToastProvider>
      <MyBookings />
    </ToastProvider>
  );
}

async function openConfirmation() {
  renderPage();
  const cancelButton = await screen.findByRole('button', { name: 'إلغاء' });
  fireEvent.click(cancelButton);
  return await screen.findByRole('dialog');
}

describe('B-7 booking cancellation confirmation', () => {
  beforeEach(() => {
    vi.mocked(fetchBookings).mockReset();
    vi.mocked(cancelBooking).mockReset();
    vi.mocked(fetchBookings).mockResolvedValue([makeBooking()]);
  });

  it('opens the confirmation dialog without sending any API request', async () => {
    const dialog = await openConfirmation();

    expect(within(dialog).getByText('تأكيد إلغاء الحجز')).toBeTruthy();
    expect(within(dialog).getByText(/الاحتفاظ بسجله في النظام/)).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'تأكيد الإلغاء' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'تراجع' })).toBeTruthy();

    expect(cancelBooking).not.toHaveBeenCalled();
    expect(fetchBookings).toHaveBeenCalledTimes(1);
  });

  it('closes on تراجع without any request or booking state change', async () => {
    const dialog = await openConfirmation();

    fireEvent.click(within(dialog).getByRole('button', { name: 'تراجع' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(cancelBooking).not.toHaveBeenCalled();
    expect(fetchBookings).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('قيد المراجعة').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('button', { name: 'إلغاء' })).toBeTruthy();
  });

  it('sends exactly one request on تأكيد الإلغاء and refreshes on success', async () => {
    vi.mocked(cancelBooking).mockResolvedValue({ message: 'تم إلغاء الحجز' });

    const dialog = await openConfirmation();
    fireEvent.click(within(dialog).getByRole('button', { name: 'تأكيد الإلغاء' }));

    expect(await screen.findByText('تم إلغاء الحجز بنجاح')).toBeTruthy();
    expect(cancelBooking).toHaveBeenCalledTimes(1);
    expect(cancelBooking).toHaveBeenCalledWith(1);
    expect(fetchBookings).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('blocks duplicate requests while the cancellation is in flight', async () => {
    const pending = deferred();
    vi.mocked(cancelBooking).mockReturnValue(pending.promise);

    const dialog = await openConfirmation();
    fireEvent.click(within(dialog).getByRole('button', { name: 'تأكيد الإلغاء' }));

    const busyConfirm = await within(dialog).findByRole('button', {
      name: 'جارٍ الإلغاء...',
    });
    fireEvent.click(busyConfirm);
    fireEvent.click(busyConfirm);
    expect(cancelBooking).toHaveBeenCalledTimes(1);

    expect(within(dialog).getByRole('button', { name: 'تراجع' }).disabled).toBe(true);
    expect(within(dialog).getByLabelText('إغلاق').disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'إلغاء' }).disabled).toBe(true);

    pending.resolve({ message: 'تم إلغاء الحجز' });
    expect(await screen.findByText('تم إلغاء الحجز بنجاح')).toBeTruthy();
    expect(cancelBooking).toHaveBeenCalledTimes(1);
  });

  it('keeps the dialog open with a clear error and unchanged booking on failure', async () => {
    vi.mocked(cancelBooking).mockRejectedValue({
      response: { status: 409, data: {} },
    });

    const dialog = await openConfirmation();
    fireEvent.click(within(dialog).getByRole('button', { name: 'تأكيد الإلغاء' }));

    expect(
      await within(dialog).findByText('تعارض في البيانات، الرجاء المحاولة مرة أخرى')
    ).toBeTruthy();

    expect(screen.queryByText('تم إلغاء الحجز بنجاح')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeTruthy();
    expect(fetchBookings).toHaveBeenCalledTimes(1);

    const roomTexts = screen.getAllByText(/قاعة المحاضرات/);
    const listRowText = roomTexts.find((element) => !element.closest('[role="dialog"]'));
    expect(listRowText).toBeTruthy();
    const row = listRowText.closest('div');
    expect(within(row).getByText('قيد المراجعة')).toBeTruthy();
    expect(within(row).queryByText('ملغي')).toBeNull();

    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'تأكيد الإلغاء' }).disabled
    ).toBe(false);
  });

  it('shows the cancel action only for pending bookings (approved/rejected/cancelled unaffected)', async () => {
    vi.mocked(fetchBookings).mockResolvedValue([
      makeBooking({ id: 1, status: 'pending' }),
      makeBooking({ id: 2, status: 'approved' }),
      makeBooking({ id: 3, status: 'rejected', rejectReason: 'القاعة محجوزة' }),
      makeBooking({ id: 4, status: 'cancelled', rejectReason: 'أُلغي بواسطة الطالب' }),
    ]);

    renderPage();

    expect((await screen.findAllByText(/قاعة المحاضرات/)).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByRole('button', { name: 'إلغاء' })).toHaveLength(1);
    expect(screen.getAllByText('تمت الموافقة').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/القاعة محجوزة/)).toBeTruthy();
    expect(screen.getByText(/أُلغي بواسطة الطالب/)).toBeTruthy();
    expect(cancelBooking).not.toHaveBeenCalled();
  });
});
