/**
 * Auth helper utilities for MediLens-360.
 * Stores the JWT access token in localStorage.
 */

const TOKEN_KEY = "medilens_token";
const EMAIL_KEY = "medilens_email";

export function getToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string, email: string): void {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(EMAIL_KEY, email);
}

export function removeToken(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EMAIL_KEY);
}

export function getEmail(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(EMAIL_KEY);
}

export function isLoggedIn(): boolean {
    return !!getToken();
}

/** Returns Authorization headers to attach to every authenticated fetch. */
export function getAuthHeaders(): Record<string, string> {
    const token = getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
}
