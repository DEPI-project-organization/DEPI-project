import apiClient from './api';

export function fetchNotifications({ signal } = {}) {
  return apiClient
    .get('/notifications', { signal })
    .then((response) => response.data.notifications);
}

export function fetchUnreadCount({ signal } = {}) {
  return apiClient
    .get('/notifications/unread-count', { signal })
    .then((response) => response.data.count);
}

export function markNotificationRead(notificationId) {
  return apiClient.patch(`/notifications/${notificationId}/read`).then((response) => response.data);
}

export function markAllNotificationsRead() {
  return apiClient.patch('/notifications/read-all').then((response) => response.data);
}
