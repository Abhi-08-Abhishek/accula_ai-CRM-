

// src/services/scheduleEngine.js
import { startOfDay, subDays, addDays } from "date-fns";
import { ensureProfessional } from "../../utils/reminder/timeUtils.js";

function hhmmToDateForDay(hhmm, baseDate) {
  const d = new Date(baseDate);
  let h = 0,
    m = 0;
  if (typeof hhmm === "number") h = hhmm;
  else if (typeof hhmm === "string") {
    if (hhmm.includes(":")) {
      const [hs, ms] = hhmm.split(":");
      h = parseInt(hs);
      m = parseInt(ms || "0");
    } else {
      h = parseInt(hhmm);
    }
  }
  d.setHours(h, m, 0, 0);
  return d;
}

export function createSchedulesFromPlan(plan, invoiceDueDate, invoiceIssueDate, options = {}) {
  const now = new Date();
  const schedules = [];
  if (!plan || !plan.mode) return [];

  const due = new Date(invoiceDueDate);

  // Professional hours config (SaaS multi-tenant aware)
  const startHour = options.professionalStartHour ?? 9;
  const endHour = options.professionalEndHour ?? 20;
  const optimalTime = options.optimalTime; // AI predicted time (e.g., 9 or 11)

  if (plan.mode === "manual") {
    for (const iso of plan.manual?.times || []) {
      const d = new Date(iso);
      if (!isNaN(d.getTime()) && d > now) {
        schedules.push(ensureProfessional(d, { professionalStartHour: startHour, professionalEndHour: endHour, optimalTime }));
      }
    }
    return schedules.sort((a, b) => a - b);
  }

  if (plan.mode === "auto") {
    const cfg = plan.auto;
    for (let i = cfg.beforeDays; i >= 1; i--) {
      for (const t of cfg.beforeTimes || []) {
        const day = subDays(startOfDay(due), i);
        const dt = hhmmToDateForDay(t, day);
        if (dt > now && dt < addDays(now, 31)) {
          schedules.push(ensureProfessional(dt, { professionalStartHour: startHour, professionalEndHour: endHour, optimalTime }));
        }
      }
    }

    for (const t of cfg.onTimes || []) {
      const dt = hhmmToDateForDay(t, startOfDay(due));
      if (dt > now) {
        schedules.push(ensureProfessional(dt, { professionalStartHour: startHour, professionalEndHour: endHour, optimalTime }));
      }
    }

    if (cfg.afterEnabled) {
      for (let i = 1; i <= (cfg.afterDays || 0); i++) {
        for (const t of cfg.afterTimes || []) {
          const day = addDays(startOfDay(due), i);
          const dt = hhmmToDateForDay(t, day);
          if (dt > now) {
            schedules.push(ensureProfessional(dt, { professionalStartHour: startHour, professionalEndHour: endHour, optimalTime }));
          }
        }
      }
    }

    return [...new Set(schedules.map((d) => d.toISOString()))]
      .map((s) => new Date(s))
      .sort((a, b) => a - b);
  }

  if (plan.mode === "slab") {
    const cfg = plan.slab;
    const startDay = subDays(startOfDay(due), cfg.beforeDays || 0);
    const endDay = addDays(startOfDay(due), cfg.afterDays || 0);

    if (cfg.callsPerDay === "hourly") {
      let cur = new Date(startDay);
      cur.setHours(0, 0, 0, 0);
      while (cur <= endDay) {
        const isWeekend = [0, 6].includes(cur.getDay());
        if (!cfg.weekendOnly || isWeekend) {
          // Constrain loop to professional hours
          for (let h = startHour; h < endHour; h++) {
            const dt = new Date(cur);
            dt.setHours(h, 0, 0, 0);
            if (dt > now) schedules.push(dt);
          }
        }
        cur.setDate(cur.getDate() + 1);
      }
    } else if (cfg.callsPerDay === "every30min") {
      let cur = new Date(startDay);
      cur.setHours(0, 0, 0, 0);
      while (cur <= endDay) {
        const isWeekend = [0, 6].includes(cur.getDay());
        if (!cfg.weekendOnly || isWeekend) {
          // Constrain loop to professional hours
          for (let h = startHour; h < endHour; h++) {
            for (let m of [0, 30]) {
              const dt = new Date(cur);
              dt.setHours(h, m, 0, 0);
              if (dt > now) schedules.push(dt);
            }
          }
        }
        cur.setDate(cur.getDate() + 1);
      }
    } else {
      let cur = new Date(startDay);
      while (cur <= endDay) {
        const isWeekend = [0, 6].includes(cur.getDay());
        if (!cfg.weekendOnly || isWeekend) {
          for (const t of cfg.times || []) {
            const dt = hhmmToDateForDay(t, cur);
            if (dt > now) {
              schedules.push(ensureProfessional(dt, { professionalStartHour: startHour, professionalEndHour: endHour, optimalTime }));
            }
          }
        }
        cur.setDate(cur.getDate() + 1);
      }
    }

    return [...new Set(schedules.map((d) => d.toISOString()))]
      .map((s) => new Date(s))
      .sort((a, b) => a - b);
  }

  return [];
}
