import express from "express";
import authController from "../../controllers/driverApp/authController.js";
import taskController from "../../controllers/driverApp/taskController.js";
import locationController from "../../controllers/driverApp/locationController.js";
import podController from "../../controllers/driverApp/podController.js";
import { authenticateDriver } from "../../middleware/driverAuth.js";

const router = express.Router();

// ============================================
// AUTH ROUTES (no auth required)
// ============================================
router.post("/auth/login", authController.login);
router.post("/auth/register", authController.register);

// ============================================
// AUTHENTICATED ROUTES
// ============================================
router.use(authenticateDriver);

// Profile
router.get("/auth/profile", authController.getProfile);
router.put("/auth/profile", authController.updateProfile);
router.post("/auth/logout", authController.logout);
router.post("/auth/change-pin", authController.changePin);

// ============================================
// TASKS
// ============================================
router.get("/tasks", taskController.getTasks);
router.get("/tasks/summary", taskController.getDailySummary);
router.get("/tasks/:id", taskController.getTaskById);
router.put("/tasks/:id/status", taskController.updateTaskStatus);
router.post("/tasks/:id/navigate", taskController.startNavigation);

// ============================================
// LOCATION
// ============================================
router.post("/location", locationController.updateLocation);
router.post("/location/batch", locationController.batchUpdateLocations);
router.post("/location/toggle", locationController.toggleSharing);
router.get("/location/history", locationController.getLocationHistory);
router.post("/location/arrival", locationController.reportArrival);

// ============================================
// POD (Proof of Delivery)
// ============================================
router.post("/pod/:shipmentId/otp/request", podController.requestOtp);
router.post("/pod/:shipmentId/otp/verify", podController.verifyOtp);
router.post("/pod/:shipmentId/upload", podController.uploadPod);
router.post("/pod/:shipmentId/complete", podController.completeDelivery);
router.post("/pod/:shipmentId/failed", podController.reportFailed);

export default router;
