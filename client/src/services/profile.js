import apiClient from './api';

export async function fetchProfile({ signal } = {}) {
  const response = await apiClient.get('/profile', { signal });
  return response.data.user;
}

export async function updateProfileName(name) {
  const response = await apiClient.patch('/profile', { name });
  return response.data.user;
}

export async function requestPasswordChange({ currentPassword, newPassword }) {
  const response = await apiClient.post(
    '/profile/change-password',
    { currentPassword, newPassword },
    { skipLogoutOn401: true }
  );
  return response.data;
}
