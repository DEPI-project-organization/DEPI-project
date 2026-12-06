export function isAdminRole(role) {
  return role === 'admin';
}

export function homeForRole(role) {
  return isAdminRole(role) ? '/admin' : '/student';
}

export function roleLabel(role) {
  if (isAdminRole(role)) return 'مسؤول';
  if (role === 'student') return 'طالب';
  return '—';
}
