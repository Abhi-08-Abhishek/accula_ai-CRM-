import express from "express";
import multer from "multer";
import { extractBankStatement, getDashboardStats, getAllTransactions } from "../../controllers/transaction/uploadpdftransaction.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";
import { requirePermission } from "../../middleware/transaction/permissionMiddleware.js";

const router = express.Router();
router.use(unifiedAuth);

// Use memory storage instead of disk storage (avoids disk writes, more SaaS-friendly)
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  }
});

// Transaction routes with permission checks
router.get("/", requirePermission('transaction', 'view'), getDashboardStats);
router.get("/list", requirePermission('transaction', 'view'), getAllTransactions);
router.post("/upload", upload.single("pdf"), extractBankStatement);

export default router;
