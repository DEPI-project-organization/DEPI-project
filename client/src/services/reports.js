import apiClient from './api';

export function reportImageUrl(imageUrl) {
  if (!imageUrl) return null;
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
  const base = (apiClient.defaults.baseURL || '').replace(/\/api\/?$/, '');
  return `${base}${imageUrl}`;
}

export function deriveReportStats(reports) {
  const list = Array.isArray(reports) ? reports : [];

  return {
    total: list.length,
    newCount: list.filter((report) => report.status === 'new').length,
  };
}

export async function fetchReports({ status, search, page, limit, signal } = {}) {
  const params = {};
  if (status && status !== 'all') params.status = status;
  if (search && search.trim()) params.search = search.trim();
  if (page) params.page = page;
  if (limit) params.limit = limit;

  const response = await apiClient.get('/reports', { params, signal });
  return { reports: response.data.reports, total: response.data.total };
}

export async function fetchReportStats({ signal } = {}) {
  const response = await apiClient.get('/reports/stats', { signal });
  return response.data.stats;
}

export async function fetchReport(reportId, { signal } = {}) {
  const response = await apiClient.get(`/reports/${reportId}`, { signal });
  return response.data.report;
}

export async function createReport(formData) {
  const response = await apiClient.post('/reports', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data.report;
}

export async function updateReportStatus(reportId, { status, rejectReason } = {}) {
  const payload = { status };
  if (status === 'rejected' && rejectReason) {
    payload.rejectReason = rejectReason;
  }

  const response = await apiClient.patch(`/reports/${reportId}/status`, payload);
  return response.data.report;
}

export async function fetchReportComments(reportId, { signal } = {}) {
  const response = await apiClient.get(`/reports/${reportId}/comments`, { signal });
  return response.data.comments;
}

export async function addReportComment(reportId, text) {
  const response = await apiClient.post(`/reports/${reportId}/comments`, { text });
  return response.data.comment;
}

export async function submitReportRating(reportId, { stars, comment } = {}) {
  const response = await apiClient.post(`/reports/${reportId}/rating`, { stars, comment });
  return response.data.rating;
}
