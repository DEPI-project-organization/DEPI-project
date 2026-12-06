import apiClient from './api';

export function fetchPublishedAnnouncements({ signal } = {}) {
  return apiClient.get('/announcements', { signal }).then((response) => response.data.announcements);
}

export function fetchAnnouncement(announcementId, { signal } = {}) {
  return apiClient
    .get(`/announcements/${announcementId}`, { signal })
    .then((response) => response.data.announcement);
}

export function fetchMyAnnouncements({ signal } = {}) {
  return apiClient
    .get('/announcements/mine', { signal })
    .then((response) => response.data.announcements);
}

export function createStudentAnnouncement(payload) {
  return apiClient.post('/announcements', payload).then((response) => response.data.announcement);
}

export function fetchReviewAnnouncements({ status, search, signal } = {}) {
  const params = status ? { status } : {};
  if (search && search.trim()) params.search = search.trim();
  return apiClient
    .get('/announcements/review', { params, signal })
    .then((response) => response.data.announcements);
}

export function fetchAnnouncementStats({ signal } = {}) {
  return apiClient.get('/announcements/stats', { signal }).then((response) => response.data.stats);
}

export function approveAnnouncement(announcementId) {
  return apiClient
    .patch(`/announcements/${announcementId}/approve`)
    .then((response) => response.data.announcement);
}

export function rejectAnnouncement(announcementId, rejectReason) {
  return apiClient
    .patch(`/announcements/${announcementId}/reject`, { rejectReason })
    .then((response) => response.data.announcement);
}

export function createOfficialAnnouncement(payload) {
  return apiClient
    .post('/announcements/official', payload)
    .then((response) => response.data.announcement);
}
