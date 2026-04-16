
// src/utils/timeUtils.js
export function nowTimeHHMM() {
  const d = new Date();
  return d.toTimeString().slice(0, 5);
}

export function isFuture(date) {
  const d = new Date(date);
  return !isNaN(d.getTime()) && d > new Date();
}

export function toISO(date) {
  return new Date(date).toISOString();
}
export function ensureProfessional(date, options = {}) {
  const dt = new Date(date);
  const startHour = options.professionalStartHour ?? 9;
  const endHour = options.professionalEndHour ?? 20;

  // Clamp optimalTime to professional window to avoid infinite postponement loops
  let optimalTime = options.optimalTime;
  if (optimalTime != null) {
    if (optimalTime < startHour) optimalTime = startHour;
    if (optimalTime >= endHour) optimalTime = startHour;
  }

  const h = dt.getHours();
  if (h < startHour) {
    dt.setHours(optimalTime ?? startHour, 0, 0, 0);
  } else if (h >= endHour) {
    dt.setDate(dt.getDate() + 1);
    dt.setHours(optimalTime ?? startHour, 0, 0, 0);
  }
  return dt;
}
