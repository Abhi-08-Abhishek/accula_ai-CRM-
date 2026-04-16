// src/repositories/reminderPlanRepository.js
// Helper to map ReminderPlan DB model to rule object (if you use ReminderPlan)
export function buildReminderRulesFromPlan(plan) {
  if (!plan) return null;
  const specificTimes = Array.isArray(plan.reminderHours) ? plan.reminderHours.map(h => `${String(h).padStart(2,'0')}:00`) : [];
  const remindersPerDay = specificTimes.length || 1;
  let daysBeforeDue = 0, daysAfterDue = 0;
  switch (plan.frequency) {
    case 'Daily': daysBeforeDue = 0; daysAfterDue = 7; break;
    case 'Weekly': daysBeforeDue = 0; daysAfterDue = 30; break;
    case 'Custom': daysBeforeDue = 0; daysAfterDue = 30; break;
    case 'Once':
    default: daysBeforeDue = 0; daysAfterDue = 0; break;
  }
  return {
    remindersPerDay,
    specificTimes,
    daysBeforeDue,
    daysAfterDue,
    totalLimit: plan.maxReminders ?? null
  };
}
