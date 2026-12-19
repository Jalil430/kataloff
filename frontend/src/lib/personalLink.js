export const REMEMBER_DAYS = 60;

export function normalizeName(value) {
  return value.trim().replace(/\s+/gu, " ");
}

export function validLookup(name, number) {
  return typeof name === "string" && name.length <= 160 &&
    /^\p{L}[\p{L}\p{M} .'’ʼ\u2010\u2011-]*$/u.test(name) &&
    typeof number === "string" && /^\d{1,32}$/.test(number);
}

// The fragment is a portable copy of the lookup fields, not a secret or a session.
export function readPersonalLink(value) {
  if (!/^v1\.[A-Za-z0-9_-]{1,1200}$/.test(value)) return null;
  try {
    const raw = atob(value.slice(3).replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
    const pair = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!Array.isArray(pair) || pair.length !== 2 || !validLookup(...pair)) return null;
    return { name: normalizeName(pair[0]), number: pair[1] };
  } catch {
    return null;
  }
}
