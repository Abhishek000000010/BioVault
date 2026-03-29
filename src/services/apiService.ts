export function getSessionToken() {
  return localStorage.getItem('biovault_session');
}

export function getAuthHeaders() {
  const token = getSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
