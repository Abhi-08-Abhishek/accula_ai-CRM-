import prisma from "../../utils/prisma.js";
import DataImportService from "../../services/import/DataImportService.js";
import TallyXMLParser from "../../services/import/parsers/TallyXMLParser.js";

/**
 * Preview and validate data before actual import
 */
export const previewImport = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { source, dataType, data } = req.body;

        if (!source || !dataType || !data) {
            return res.status(400).json({ success: false, message: "Missing required fields: source, dataType, data" });
        }

        const previewData = await DataImportService.preview(companyId, source, dataType, data);

        res.json({
            success: true,
            data: previewData
        });
    } catch (error) {
        console.error("[ImportController] previewImport error:", error);
        res.status(error.status || 500).json({
            success: false,
            message: error.message || "Failed to preview import"
        });
    }
};

/**
 * Execute the final import into the database
 */
export const executeImport = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const createdById = userId || employeeId;
        const { source, dataType, data, fileName, options } = req.body;

        if (!source || !dataType || !data) {
            return res.status(400).json({ success: false, message: "Missing required fields: source, dataType, data" });
        }

        const result = await DataImportService.execute(companyId, createdById, source, dataType, data, fileName, options);

        res.json({
            success: true,
            message: `Import completed: ${result.successCount} success, ${result.errorCount} errors, ${result.skippedCount} skipped`,
            data: result
        });
    } catch (error) {
        console.error("[ImportController] executeImport error:", error);
        res.status(error.status || 500).json({
            success: false,
            message: error.message || "Failed to execute import"
        });
    }
};

/**
 * Parse Tally XML raw data into structured JSON
 */
export const parseTallyXML = async (req, res) => {
    try {
        const { xml } = req.body;
        if (!xml) {
            return res.status(400).json({ success: false, message: "XML content is required" });
        }

        const parsedData = await TallyXMLParser.parse(xml);

        res.json({
            success: true,
            data: parsedData
        });
    } catch (error) {
        console.error("[ImportController] parseTallyXML error:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Failed to parse Tally XML"
        });
    }
};

/**
 * Get import history for the current company
 */
export const getHistory = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const history = await prisma.importBatch.findMany({
            where: { companyId },
            orderBy: { createdAt: "desc" }
        });

        if (!history) {
            return res.json({ success: true, data: [] });
        }

        res.json({
            success: true,
            data: history
        });
    } catch (error) {
        console.error("[ImportController] getHistory error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch import history"
        });
    }
};

/**
 * Get a specific import batch by ID (for progress polling)
 */
export const getBatch = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { batchId } = req.params;

        const batch = await prisma.importBatch.findFirst({
            where: { id: batchId, companyId }
        });

        if (!batch) {
            return res.status(404).json({ success: false, message: "Batch not found" });
        }

        res.json({
            success: true,
            data: batch
        });
    } catch (error) {
        console.error("[ImportController] getBatch error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch import batch details"
        });
    }
};

/**
 * Rollback a specific import batch
 */
export const rollbackImport = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { batchId } = req.params;

        const result = await DataImportService.rollback(companyId, batchId);

        res.json({
            success: true,
            message: "Rollback successful",
            data: result
        });
    } catch (error) {
        console.error("[ImportController] rollbackImport error:", error);
        res.status(error.status || 500).json({
            success: false,
            message: error.message || "Failed to rollback import"
        });
    }
};

/**
 * Get import template structure or file
 */
export const getTemplate = async (req, res) => {
    try {
        const { dataType } = req.params;
        const template = await DataImportService.getTemplate(dataType);

        res.json({
            success: true,
            data: template
        });
    } catch (error) {
        console.error("[ImportController] getTemplate error:", error);
        res.status(404).json({
            success: false,
            message: "Template not found"
        });
    }
};
