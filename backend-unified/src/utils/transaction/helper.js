// src/utils/utils_helpers.js
// small helper used by parser to normalize dates

const MONTHS_SHORT = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];

export const tryParseDateHelper = (s) => {
  if (!s) return null;
  s = s.trim();
  // try ISO / native
  const iso = new Date(s);
  if (!isNaN(iso)) return iso.toISOString();

  // dd-mm-yyyy or dd/mm/yyyy
  const dmy = s.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (dmy) {
    let [ , dd, mm, yy ] = dmy;
    if (yy.length === 2) yy = '20' + yy;
    mm = mm.padStart(2,'0'); dd = dd.padStart(2,'0');
    const formatted = `${yy}-${mm}-${dd}`;
    const dt = new Date(formatted);
    if (!isNaN(dt)) return dt.toISOString();
  }

  // 1 Jan 2025
  const dm = s.match(/(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})/);
  if (dm) {
    let [ , dd, mon, yy] = dm;
    const idx = MONTHS_SHORT.findIndex(x => x === mon.toLowerCase().slice(0,3));
    if (idx >= 0) {
      const mm = String(idx + 1).padStart(2,'0');
      const formatted = `${yy}-${mm}-${dd.padStart(2,'0')}`;
      const dt = new Date(formatted);
      if (!isNaN(dt)) return dt.toISOString();
    }
  }

  return null;
};
