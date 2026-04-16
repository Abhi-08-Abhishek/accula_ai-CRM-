
// src/utils/phoneUtils.js
export function normalizePhone(phone, defaultCountryPrefix = "+91") {
  if (!phone) return null;
  const s = String(phone).trim();
  if (s.startsWith("+")) return s;
  const digits = s.replace(/\D/g, "");
  if (!digits) return null;
  return defaultCountryPrefix + digits;
}
