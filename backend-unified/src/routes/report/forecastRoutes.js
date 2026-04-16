// routes/forecastRoutes.js
import express from "express";
import { generateMonthlyForecast } from "../../controllers/report/forecastController.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";

const router = express.Router();

router.use(unifiedAuth)

router.get("/forecast/generate", generateMonthlyForecast);

export default router;

// GET /api/forecast/generate
