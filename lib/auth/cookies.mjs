export const SESSION_COOKIE = "__Host-yos_session";
export const FLOW_COOKIE = "__Host-yos_oauth";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
export const FLOW_MAX_AGE_SECONDS = 60 * 10;

/** @param {string | null | undefined} header @param {string} name */
export function readCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      const value = part.slice(index + 1).trim();
      return value || null;
    }
  }
  return null;
}

/** @param {string} name @param {string} value @param {number} maxAgeSeconds */
export function serializeCookie(name, value, maxAgeSeconds) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

/** @param {string} name */
export function clearCookie(name) {
  return `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
