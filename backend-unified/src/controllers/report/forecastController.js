// controllers/forecastController.js
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("forecast-controller");
import { generateForecast } from "../../utils/report/Forecast.js";

export const generateMonthlyForecast = async (req, res) => {
  const { userId, employeeId, companyId } = req.context;
  // logger.debug("userId, employeeId, companyId", userId, employeeId, companyId)
  try {
    if ((!userId && !employeeId) || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized: Missing company context" });


    const transactions = await prisma.transaction.findMany({
      where: { companyId: companyId },
    });

    if (!transactions.length) {
      return res.status(200).json({
        success: true,
        message: "No transaction data available for forecasting yet.",
        forecast: {
          predictedIncome: "₹0",
          predictedExpenses: "₹0",
          roi: "0%",
          isPlaceholder: true
        }
      });
    }

    const { predictedIncome, predictedExpenses, roi } = generateForecast(transactions);
    const month = new Date().toLocaleString("default", { month: "short", year: "numeric" });

    // Use upsert to handle duplicate month forecasts
    const forecast = await prisma.forecast.upsert({
      where: {
        companyId_month: {
          companyId: companyId,
          month,
        },
      },
      update: {
        predictedIncome,
        predictedExpenses,
        roi,
      },
      create: {
        companyId: companyId,
        month,
        predictedIncome,
        predictedExpenses,
        roi,
      },
    });

    res.status(201).json({
      success: true,
      message: "📈 Forecast generated successfully",
      forecast: {
        companyId: forecast.companyId,
        month: forecast.month,
        predictedIncome: `₹${forecast.predictedIncome.toLocaleString()}`,
        predictedExpenses: `₹${forecast.predictedExpenses.toLocaleString()}`,
        roi: `${forecast.roi}%`,
        createdAt: forecast.createdAt,
      },
    });
  } catch (err) {
    console.error("Error generating forecast:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

