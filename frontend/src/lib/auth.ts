import { ConnectionStatus } from "../types/chat";

const AUTH_TOKEN_KEY = "auth_token";
const AUTH_USER_KEY = "auth_user";
const AUTH_WS_KEY = "auth_ws";
const AUTH_WS_STATUS_KEY = "auth_ws_status";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  dateOfBirth: string;
  createdAt: string;
  updatedAt: string;
}

export function getAuthToken(): string | null {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function getAuthUser(): AuthUser | null {
  const rawUser = localStorage.getItem(AUTH_USER_KEY);
  if (!rawUser) return null;

  try {
    return JSON.parse(rawUser) as AuthUser;
  } catch {
    return null;
  }
}

export function getAuthWebSocketUrl(): string | null {
  return localStorage.getItem(AUTH_WS_KEY);
}

export function getStoredWebSocketConnectionStatus(): ConnectionStatus | null {
  const status = localStorage.getItem(AUTH_WS_STATUS_KEY);
  if (
    status === ConnectionStatus.CONNECTED ||
    status === ConnectionStatus.DISCONNECTED
  ) {
    return status;
  }
  return null;
}

export function setStoredWebSocketConnectionStatus(
  status: ConnectionStatus
): void {
  localStorage.setItem(AUTH_WS_STATUS_KEY, status);
}

export function setAuthSession(token: string, user: AuthUser, wsUrl?: string): void {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));

  if (wsUrl) {
    localStorage.setItem(AUTH_WS_KEY, wsUrl);
  } else {
    localStorage.removeItem(AUTH_WS_KEY);
  }
}

export function clearAuthSession(): void {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
  localStorage.removeItem(AUTH_WS_KEY);
  localStorage.removeItem(AUTH_WS_STATUS_KEY);
}

export function isAuthenticated(): boolean {
  return !!getAuthToken();
}
