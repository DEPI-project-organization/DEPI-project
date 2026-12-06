import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import Alert from '../ui/Alert';
import { LoadingState, EmptyState, ErrorState } from '../ui/FeedbackStates';
import {
  fetchNotifications,
  fetchUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from '../../services/notifications';
import { getApiErrorMessage } from '../../utils/apiError';
import { formatDateOnly } from '../../utils/arabic';

function BellIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M12 3a6 6 0 0 0-6 6v3.5L4.5 16a1 1 0 0 0 .9 1.5h13.2a1 1 0 0 0 .9-1.5L18 12.5V9a6 6 0 0 0-6-6Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M10 19a2 2 0 0 0 4 0"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function NotificationBell({ onClose }) {
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [listAttempt, setListAttempt] = useState(0);
  const [listCompletedAttempt, setListCompletedAttempt] = useState(-1);
  const [listData, setListData] = useState(null);
  const [listError, setListError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const buttonRef = useRef(null);
  const panelRef = useRef(null);

  const [count, setCount] = useState(null);
  const countSeqRef = useRef(0);

  const refreshCount = useCallback(async () => {
    const seq = ++countSeqRef.current;
    try {
      const value = await fetchUnreadCount();
      if (seq !== countSeqRef.current) return;
      setCount(typeof value === 'number' ? value : null);
    } catch {
      if (seq !== countSeqRef.current) return;
      setCount(null);
    }
  }, []);

  useEffect(() => {
    async function initialLoad() {
      await refreshCount();
    }

    initialLoad();

    return () => {
      countSeqRef.current += 1;
    };
  }, [refreshCount]);

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        refreshCount();
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [refreshCount]);

  const unread = typeof count === 'number' ? count : null;

  const listSettled = listAttempt === listCompletedAttempt;
  const notifications = listSettled ? listData : null;
  const listLoading = open && !listSettled;
  const visibleListError = listSettled ? listError : null;

  useEffect(() => {
    if (listAttempt === 0) return undefined;

    const controller = new AbortController();
    let cancelled = false;

    fetchNotifications({ signal: controller.signal })
      .then((data) => {
        if (cancelled) return;
        setListData(data);
        setListError(null);
        setListCompletedAttempt(listAttempt);
      })
      .catch((loadError) => {
        if (cancelled || controller.signal.aborted) return;
        setListData(null);
        setListError(getApiErrorMessage(loadError));
        setListCompletedAttempt(listAttempt);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [listAttempt]);

  useEffect(() => {
    if (!open) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false);
    }

    function handleMouseDown(event) {
      if (panelRef.current?.contains(event.target)) return;
      if (buttonRef.current?.contains(event.target)) return;
      setOpen(false);
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [open]);

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    setActionError('');

    if (next) {
      setListAttempt((current) => current + 1);
      refreshCount();
    }
  }

  function retryList() {
    setListAttempt((current) => current + 1);
  }

  async function handleSelect(notification) {
    if (busy) return;

    setActionError('');

    if (notification.isRead) {
      setOpen(false);
      if (notification.link) navigate(notification.link);
      onClose?.();
      return;
    }

    setBusy(true);

    try {
      await markNotificationRead(notification.id);
      setListData((current) =>
        (current || []).map((item) =>
          item.id === notification.id ? { ...item, isRead: true } : item
        )
      );
      setCount((current) =>
        typeof current === 'number' ? Math.max(0, current - 1) : current
      );
      refreshCount();
      setOpen(false);
      if (notification.link) navigate(notification.link);
      onClose?.();
    } catch (caughtError) {
      setActionError(getApiErrorMessage(caughtError));
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkAll() {
    if (busy || listLoading || !notifications) return;

    setActionError('');

    setBusy(true);

    try {
      await markAllNotificationsRead();
      setListData((current) => (current || []).map((item) => ({ ...item, isRead: true })));
      setCount(0);
      refreshCount();
    } catch (caughtError) {
      setActionError(getApiErrorMessage(caughtError));
    } finally {
      setBusy(false);
    }
  }

  const hasUnread = (notifications || []).some((notification) => !notification.isRead);

  const panel = open
    ? createPortal(
        <div
          ref={panelRef}
          role="dialog"
          aria-label="الإشعارات"
          className="fixed left-4 right-4 top-16 z-50 overflow-hidden rounded-card bg-surface shadow-card ring-1 ring-line md:left-auto md:right-80 md:top-20 md:w-96"
        >
          <div className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-3">
            <span className="text-sm font-bold text-content">الإشعارات</span>
            <button
              type="button"
              onClick={handleMarkAll}
              disabled={busy || listLoading || !hasUnread}
              className="text-xs font-semibold text-primary transition-colors hover:text-primary-hover disabled:pointer-events-none disabled:opacity-50"
            >
              تحديد الكل كمقروء
            </button>
          </div>

          {actionError && (
            <div className="px-4 pt-3">
              <Alert>{actionError}</Alert>
            </div>
          )}

          <div className="max-h-80 overflow-y-auto px-2 py-2">
            {listLoading && <LoadingState label="جارٍ تحميل الإشعارات..." />}

            {!listLoading && visibleListError && (
              <ErrorState message={visibleListError} onRetry={retryList} />
            )}

            {!listLoading && !visibleListError && (notifications || []).length === 0 && (
              <EmptyState message="لا توجد إشعارات" />
            )}

            {!listLoading &&
              !visibleListError &&
              (notifications || []).map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handleSelect(notification)}
                  className="flex w-full items-start gap-3 rounded-control px-3 py-3 text-start transition-colors hover:bg-bg disabled:pointer-events-none"
                >
                  <span
                    className={`mt-2 h-2 w-2 shrink-0 rounded-full ${
                      notification.isRead ? 'bg-line' : 'bg-primary'
                    }`}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-sm leading-6 ${
                        notification.isRead ? 'text-content-muted' : 'font-semibold text-content'
                      }`}
                    >
                      {notification.text}
                    </span>
                    <span className="mt-1 block text-xs text-content-muted">
                      {formatDateOnly(notification.createdAt)}
                    </span>
                  </span>
                </button>
              ))}
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          typeof unread === 'number' && unread > 0
            ? `الإشعارات (${unread} غير مقروء)`
            : 'الإشعارات'
        }
        className="flex w-full items-center justify-between gap-2 rounded-control px-4 py-3.5 text-base font-semibold text-sidebar-muted transition-colors hover:bg-white/10 hover:text-sidebar-text"
      >
        <span className="flex items-center gap-3">
          <BellIcon />
          الإشعارات
        </span>

        {typeof unread === 'number' && unread > 0 && (
          <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-xs font-bold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {panel}
    </>
  );
}
