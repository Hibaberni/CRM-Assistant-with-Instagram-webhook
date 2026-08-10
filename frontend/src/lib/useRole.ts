export function getUserRole(): string | null {
  try {
    const token = localStorage.getItem('token');
    if (!token) return null;
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.role || 'AGENT';
  } catch { return null; }
}

export function hasRole(allowedRoles: string[]): boolean {
  const role = getUserRole();
  return role ? allowedRoles.includes(role) : false;
}
