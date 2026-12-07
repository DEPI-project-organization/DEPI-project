import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../src/services/notifications', () => ({
  fetchNotifications: vi.fn(),
  fetchUnreadCount: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

import NotificationBell from '../src/components/layout/NotificationBell';
import {
  fetchNotifications,
  fetchUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from '../src/services/notifications';

function makeNotification(overrides = {}) {
  return {
    id: 11,
    text: 'إشعار اختباري',
    link: null,
    isRead: false,
    createdAt: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}

function renderBell() {
  return render(
    <MemoryRouter>
      <NotificationBell />
    </MemoryRouter>
  );
}

function bellButton() {
  return screen.getByRole('button', { name: /^الإشعارات/ });
}

function setVisibility(state) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  fetchUnreadCount.mockResolvedValue(0);
  fetchNotifications.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  delete document.visibilityState;
  vi.restoreAllMocks();
});

describe('S-12 unread badge — initial load', () => {
  it('shows the backend unread count on mount and does not fetch the list yet', async () => {
    fetchUnreadCount.mockResolvedValue(3);

    renderBell();

    expect(await screen.findByText('3')).toBeTruthy();
    expect(bellButton().getAttribute('aria-label')).toBe('الإشعارات (3 غير مقروء)');
    expect(fetchUnreadCount).toHaveBeenCalledTimes(1);
    expect(fetchNotifications).not.toHaveBeenCalled();
  });

  it('renders no badge while the initial count request has not succeeded', async () => {
    fetchUnreadCount.mockRejectedValueOnce(new Error('network down'));

    renderBell();
    await act(async () => {});

    expect(screen.queryByText(/^\d+$/)).toBeNull();
    expect(bellButton().getAttribute('aria-label')).toBe('الإشعارات');
  });
});

describe('S-12 unread badge — refresh triggers', () => {
  it('refetches the unread count when the dropdown opens, even after a successful load', async () => {
    fetchUnreadCount.mockResolvedValueOnce(3).mockResolvedValue(5);

    renderBell();
    expect(await screen.findByText('3')).toBeTruthy();

    fireEvent.click(bellButton());

    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(await screen.findByText('5')).toBeTruthy();
    expect(bellButton().getAttribute('aria-label')).toBe('الإشعارات (5 غير مقروء)');
    expect(fetchUnreadCount).toHaveBeenCalledTimes(2);
    expect(fetchNotifications).toHaveBeenCalledTimes(1);
  });

  it('refetches the unread count when the tab becomes visible again', async () => {
    fetchUnreadCount.mockResolvedValueOnce(2).mockResolvedValue(4);

    renderBell();
    expect(await screen.findByText('2')).toBeTruthy();

    setVisibility('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    await act(async () => {});
    expect(fetchUnreadCount).toHaveBeenCalledTimes(1);

    setVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));

    expect(await screen.findByText('4')).toBeTruthy();
    expect(fetchUnreadCount).toHaveBeenCalledTimes(2);
  });

  it('removes the visibilitychange listener on unmount', async () => {
    fetchUnreadCount.mockResolvedValue(1);

    const { unmount } = renderBell();
    expect(await screen.findByText('1')).toBeTruthy();

    unmount();
    setVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await act(async () => {});

    expect(fetchUnreadCount).toHaveBeenCalledTimes(1);
  });
});

describe('S-12 unread badge — read mutations', () => {
  it('decrements immediately after marking one notification read, then reconciles with the backend', async () => {
    let resolveReconcile;
    fetchUnreadCount
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(2)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveReconcile = resolve;
          })
      );
    fetchNotifications.mockResolvedValue([
      makeNotification({ id: 11, text: 'إشعار أول' }),
      makeNotification({
        id: 12,
        text: 'إشعار ثانٍ',
        createdAt: '2026-11-01T09:00:00.000Z',
      }),
    ]);
    markNotificationRead.mockResolvedValue({ message: 'تم تحديد الإشعار كمقروء' });

    renderBell();
    expect(await screen.findByText('2')).toBeTruthy();

    fireEvent.click(bellButton());
    fireEvent.click(await screen.findByText('إشعار أول'));

    expect(await screen.findByText('1')).toBeTruthy();
    expect(markNotificationRead).toHaveBeenCalledTimes(1);
    expect(markNotificationRead).toHaveBeenCalledWith(11);
    expect(fetchUnreadCount).toHaveBeenCalledTimes(3);

    await act(async () => {
      resolveReconcile(5);
    });

    expect(await screen.findByText('5')).toBeTruthy();
    expect(bellButton().getAttribute('aria-label')).toBe('الإشعارات (5 غير مقروء)');
  });

  it('keeps the badge unchanged and shows an error when marking one notification read fails', async () => {
    fetchUnreadCount.mockResolvedValue(2);
    fetchNotifications.mockResolvedValue([makeNotification({ id: 11 })]);
    markNotificationRead.mockRejectedValue(new Error('network down'));

    renderBell();
    expect(await screen.findByText('2')).toBeTruthy();

    fireEvent.click(bellButton());
    fireEvent.click(await screen.findByText('إشعار اختباري'));

    expect(
      await screen.findByText('تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى')
    ).toBeTruthy();
    expect(bellButton().getAttribute('aria-label')).toBe('الإشعارات (2 غير مقروء)');
    expect(markNotificationRead).toHaveBeenCalledTimes(1);
    expect(fetchUnreadCount).toHaveBeenCalledTimes(2);
  });

  it('sets the badge to zero after marking all as read and reconciles with the backend', async () => {
    let resolveReconcile;
    fetchUnreadCount
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(3)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveReconcile = resolve;
          })
      );
    fetchNotifications.mockResolvedValue([
      makeNotification({ id: 11, text: 'إشعار أول' }),
      makeNotification({
        id: 12,
        text: 'إشعار ثانٍ',
        createdAt: '2026-11-01T09:00:00.000Z',
      }),
    ]);
    markAllNotificationsRead.mockResolvedValue({
      message: 'تم تحديد جميع الإشعارات كمقروءة',
    });

    renderBell();
    expect(await screen.findByText('3')).toBeTruthy();

    fireEvent.click(bellButton());
    const markAllButton = await screen.findByRole('button', {
      name: 'تحديد الكل كمقروء',
    });
    expect(markAllButton.disabled).toBe(false);
    fireEvent.click(markAllButton);

    await waitFor(() => {
      expect(bellButton().getAttribute('aria-label')).toBe('الإشعارات');
    });
    expect(markAllNotificationsRead).toHaveBeenCalledTimes(1);
    expect(fetchUnreadCount).toHaveBeenCalledTimes(3);
    expect(screen.queryByText('3')).toBeNull();

    await act(async () => {
      resolveReconcile(0);
    });

    expect(bellButton().getAttribute('aria-label')).toBe('الإشعارات');
    expect(screen.queryByText('3')).toBeNull();
    expect(screen.queryByText('0')).toBeNull();
  });

  it('keeps the badge unchanged when marking all as read fails', async () => {
    fetchUnreadCount.mockResolvedValue(3);
    fetchNotifications.mockResolvedValue([makeNotification({ id: 11 })]);
    markAllNotificationsRead.mockRejectedValue(new Error('network down'));

    renderBell();
    expect(await screen.findByText('3')).toBeTruthy();

    fireEvent.click(bellButton());
    fireEvent.click(await screen.findByRole('button', { name: 'تحديد الكل كمقروء' }));

    expect(
      await screen.findByText('تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى')
    ).toBeTruthy();
    expect(bellButton().getAttribute('aria-label')).toBe('الإشعارات (3 غير مقروء)');
    expect(fetchUnreadCount).toHaveBeenCalledTimes(2);
  });
});

describe('S-12 unread badge — failure recovery and stale responses', () => {
  it('recovers the badge when a later request succeeds after a failed count fetch', async () => {
    fetchUnreadCount.mockRejectedValueOnce(new Error('network down'));

    renderBell();
    await act(async () => {});
    expect(screen.queryByText(/^\d+$/)).toBeNull();

    fetchUnreadCount.mockResolvedValue(4);
    fireEvent.click(bellButton());

    expect(await screen.findByText('4')).toBeTruthy();
    expect(bellButton().getAttribute('aria-label')).toBe('الإشعارات (4 غير مقروء)');
  });

  it('does not let a slower earlier count response overwrite a newer one', async () => {
    let resolveInitial;
    fetchUnreadCount
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveInitial = resolve;
          })
      )
      .mockResolvedValueOnce(5);

    renderBell();
    expect(screen.queryByText(/^\d+$/)).toBeNull();

    fireEvent.click(bellButton());
    expect(await screen.findByText('5')).toBeTruthy();
    expect(fetchUnreadCount).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveInitial(9);
    });

    expect(screen.getByText('5')).toBeTruthy();
    expect(screen.queryByText('9')).toBeNull();
    expect(bellButton().getAttribute('aria-label')).toBe('الإشعارات (5 غير مقروء)');
  });
});
