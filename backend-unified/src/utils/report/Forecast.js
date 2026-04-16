// utils/aiForecastUtils.js
export const generateForecast = (transactions) => {
  const monthlyData = {};

  // Group by month (sum income/expense)
  transactions.forEach((tx) => {
    if (!tx.date || !tx.amount) return;

    const month = new Date(tx.date).toLocaleString("default", {
      month: "short",
      year: "numeric",
    });

    if (!monthlyData[month]) monthlyData[month] = { income: 0, expense: 0 };

    if (tx.type === "credit") monthlyData[month].income += tx.amount;
    if (tx.type === "debit") monthlyData[month].expense += tx.amount;
  });

  const months = Object.keys(monthlyData).sort(
    (a, b) => new Date(a) - new Date(b)
  );
  const last3 = months.slice(-3);

  if (last3.length === 0)
    return { predictedIncome: 0, predictedExpenses: 0, roi: 0 };

  const avgIncome =
    last3.reduce((sum, m) => sum + monthlyData[m].income, 0) / last3.length;
  const avgExpense =
    last3.reduce((sum, m) => sum + monthlyData[m].expense, 0) / last3.length;

  const incomeGrowth =
    ((monthlyData[months.at(-1)]?.income || avgIncome) -
      (monthlyData[months.at(-2)]?.income || avgIncome)) /
      (monthlyData[months.at(-2)]?.income || avgIncome || 1);

  const expenseGrowth =
    ((monthlyData[months.at(-1)]?.expense || avgExpense) -
      (monthlyData[months.at(-2)]?.expense || avgExpense)) /
      (monthlyData[months.at(-2)]?.expense || avgExpense || 1);

  // Limit extreme growth rates to prevent unrealistic spikes
  const safeIncomeGrowth = Math.min(Math.max(incomeGrowth, -0.5), 0.5);
  const safeExpenseGrowth = Math.min(Math.max(expenseGrowth, -0.5), 0.5);

  const predictedIncome = avgIncome * (1 + safeIncomeGrowth * 0.5);
  const predictedExpense = avgExpense * (1 + safeExpenseGrowth * 0.5);
  const roi =
    predictedExpense > 0
      ? ((predictedIncome - predictedExpense) / predictedExpense) * 100
      : 0;

  return {
    predictedIncome: Math.round(predictedIncome),
    predictedExpenses: Math.round(predictedExpense),
    roi: parseFloat(roi.toFixed(2)),
  };
};
