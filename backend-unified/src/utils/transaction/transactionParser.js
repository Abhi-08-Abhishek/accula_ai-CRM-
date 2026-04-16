// src/utils/transactionParser.js
// Generic text -> transaction rows parser using heuristics and regexes

import { tryParseDateHelper } from "./utils_helpers.js"; // small helper below

const parseAmount = (raw) => {
  if (raw == null) return 0;
  const cleaned = String(raw).replace(/[,\s₹$]/g, "").replace(/\(/g, "-").replace(/\)/g, "");
  const n = Number(cleaned);
  if (!isFinite(n)) return 0;
  return Math.abs(n);
};

const detectType = (raw, desc = "") => {
  const d = (desc || "").toLowerCase();
  if (/\b(cr|credit|credited|deposit|refund|drcr)\b/.test(d)) return "credit";
  if (/\b(dr|debit|withdrawal|paid|sent|purchase|pos|atm|withdraw|payment)\b/.test(d)) return "debit";
  const r = String(raw || "");
  if (/-/.test(r)) return "debit";
  // fallback: if description contains 'credit' or 'cr'
  if (/\bcredit\b/.test(d)) return "credit";
  return "debit";
};

export const parseTransactions = (text) => {
  if (!text || !text.trim()) return [];

  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const results = [];

  // Common row regexes for bank statements
  const rowPatterns = [
    // Date  Description  Debit  Credit  Balance
    /^(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\s+(.+?)\s+([\d,().₹$-]+)\s+([\d,().₹$-]+)\s+([\d,().₹$-]+)$/,
    // Date  Description  Amount  Balance
    /^(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\s+(.+?)\s+([\d,().₹$-]+)\s+([\d,().₹$-]+)$/,
    // Date  Description  Debit  Credit
    /^(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\s+(.+?)\s+([\d,().₹$-]+)\s+([\d,().₹$-]+)$/,
    // Date Description Amount
    /^(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\s+(.+?)\s+([\d,().₹$-]+)$/,
  ];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let matched = false;

    for (const rx of rowPatterns) {
      const m = line.match(rx);
      if (m) {
        matched = true;
        // handle by groups count
        if (m.length === 6) {
          // 1:date, 2:desc, 3:debit,4:credit,5:balance OR Date Desc Debit Credit Balance
          const [ , dateRaw, desc, debitRaw, creditRaw, balRaw ] = m;
          const date = tryParseDateHelper(dateRaw);
          let amount = 0, type = "debit";
          if (creditRaw && /\d/.test(creditRaw)) { amount = parseAmount(creditRaw); type = "credit"; }
          else amount = parseAmount(debitRaw);
          results.push({ date, description: desc, amount, type, balance: parseAmount(balRaw), meta: { rawLine: line } });
        } else if (m.length === 5) {
          // 1:date,2:desc,3:amt,4:bal (?) or Date Desc Amount Balance
          const [ , dateRaw, desc, amtRaw, balRaw ] = m;
          const date = tryParseDateHelper(dateRaw);
          const amount = parseAmount(amtRaw);
          const type = detectType(amtRaw, desc);
          results.push({ date, description: desc, amount, type, balance: parseAmount(balRaw), meta: { rawLine: line } });
        } else if (m.length === 4) {
          const [ , dateRaw, desc, amtRaw ] = m;
          const date = tryParseDateHelper(dateRaw);
          const amount = parseAmount(amtRaw);
          const type = detectType(amtRaw, desc);
          results.push({ date, description: desc, amount, type, balance: null, meta: { rawLine: line } });
        }
        break;
      }
    }

    if (!matched) {
      // attempt to merge with next line if next looks like amount
      const next = lines[i+1];
      if (next && /[\d,().₹$-]{2,}/.test(next)) {
        const merged = `${line} ${next}`;
        const m2 = merged.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\s+(.+?)\s+([\d,().₹$-]+)/);
        if (m2) {
          const [, dateRaw, desc, amtRaw] = m2;
          const date = tryParseDateHelper(dateRaw);
          const amount = parseAmount(amtRaw);
          const type = detectType(amtRaw, desc);
          results.push({ date, description: desc, amount, type, balance: null, meta: { rawLine: merged } });
          i++;
          continue;
        }
      }

      const amtMatch = line.match(/([\d,().₹$-]{3,})/);
      if (amtMatch) {
        const amount = parseAmount(amtMatch[1]);
        const dateMatch = line.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/);
        const date = dateMatch ? tryParseDateHelper(dateMatch[1]) : null;
        results.push({ date, description: line, amount, type: detectType(null, line), balance: null, meta: { rawLine: line } });
      }
    }
  }

  // sort known-date entries ascending, keep unknown at end
  const withDates = results.filter(r => r.date).sort((a,b) => new Date(a.date) - new Date(b.date));
  const withoutDates = results.filter(r => !r.date);
  return withDates.concat(withoutDates).map(r => ({ ...r, id: Math.random().toString(36).slice(2,9) }));
};
