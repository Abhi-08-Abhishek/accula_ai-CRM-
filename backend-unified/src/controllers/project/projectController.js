import prisma from "../../utils/prisma.js";

// ============================================
// PROJECT CRUD
// ============================================

/**
 * Get all projects for a company
 */
export const getAllProjects = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { customerId, status } = req.query;

        const where = { companyId };
        if (customerId) where.customerId = customerId;
        if (status) where.status = status;

        const projects = await prisma.project.findMany({
            where,
            include: {
                customer: { select: { id: true, name: true } },
                milestones: {
                    orderBy: { sortOrder: 'asc' }
                },
                _count: { select: { invoices: true, milestones: true } }
            },
            orderBy: { createdAt: 'desc' }
        });

        // Calculate progress for each project
        const projectsWithProgress = projects.map(project => {
            const totalMilestones = project.milestones.length;
            const completedMilestones = project.milestones.filter(m =>
                m.status === 'Completed' || m.status === 'Invoiced'
            ).length;
            const totalMilestoneValue = project.milestones.reduce((sum, m) => sum + m.amount, 0);
            const completedValue = project.milestones
                .filter(m => m.status !== 'Pending')
                .reduce((sum, m) => sum + m.amount, 0);

            return {
                ...project,
                progress: {
                    percentage: totalMilestones > 0
                        ? Math.round((completedMilestones / totalMilestones) * 100)
                        : 0,
                    completedMilestones,
                    totalMilestones,
                    completedValue,
                    totalMilestoneValue,
                    remainingBillable: totalMilestoneValue - project.totalBilled
                }
            };
        });

        res.json({ success: true, data: projectsWithProgress });
    } catch (err) {
        console.error("Get projects error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get project by ID with full details
 */
export const getProjectById = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const project = await prisma.project.findFirst({
            where: { id, companyId },
            include: {
                customer: { select: { id: true, name: true, email: true } },
                milestones: {
                    orderBy: { sortOrder: 'asc' },
                    include: {
                        invoices: {
                            select: { id: true, invoiceNumber: true, totalAmount: true, status: true }
                        }
                    }
                },
                invoices: {
                    select: { id: true, invoiceNumber: true, totalAmount: true, status: true, issueDate: true }
                }
            }
        });

        if (!project) {
            return res.status(404).json({ success: false, message: "Project not found" });
        }

        res.json({ success: true, data: project });
    } catch (err) {
        console.error("Get project error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Create a new project
 */
export const createProject = async (req, res) => {
    try {
        const { companyId, userId } = req.context;
        const {
            name, description, code, customerId,
            totalBudget, startDate, endDate, milestones
        } = req.body;

        if (!name || !customerId) {
            return res.status(400).json({
                success: false,
                message: "Project name and customer are required"
            });
        }

        // Generate project code if not provided
        const projectCode = code || `PRJ-${Date.now().toString(36).toUpperCase()}`;

        const project = await prisma.project.create({
            data: {
                companyId,
                customerId,
                name,
                description,
                code: projectCode,
                totalBudget: totalBudget || 0,
                startDate: startDate ? new Date(startDate) : null,
                endDate: endDate ? new Date(endDate) : null,
                createdById: userId,
                milestones: milestones ? {
                    create: milestones.map((m, index) => ({
                        name: m.name,
                        description: m.description,
                        percentage: m.percentage || 0,
                        amount: m.amount || 0,
                        dueDate: m.dueDate ? new Date(m.dueDate) : null,
                        sortOrder: index
                    }))
                } : undefined
            },
            include: {
                customer: { select: { id: true, name: true } },
                milestones: { orderBy: { sortOrder: 'asc' } }
            }
        });

        res.status(201).json({ success: true, data: project });
    } catch (err) {
        if (err.code === 'P2002') {
            return res.status(400).json({ success: false, message: "Project code already exists" });
        }
        console.error("Create project error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Update a project
 */
export const updateProject = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { name, description, code, totalBudget, startDate, endDate, status } = req.body;

        const project = await prisma.project.update({
            where: { id, companyId },
            data: {
                name,
                description,
                code,
                totalBudget,
                startDate: startDate ? new Date(startDate) : undefined,
                endDate: endDate ? new Date(endDate) : undefined,
                status
            },
            include: {
                customer: { select: { id: true, name: true } },
                milestones: { orderBy: { sortOrder: 'asc' } }
            }
        });

        res.json({ success: true, data: project });
    } catch (err) {
        console.error("Update project error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Delete a project
 */
export const deleteProject = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        // Check if project has invoices
        const invoiceCount = await prisma.invoice.count({ where: { projectId: id } });
        if (invoiceCount > 0) {
            return res.status(400).json({
                success: false,
                message: `Cannot delete project with ${invoiceCount} invoices`
            });
        }

        await prisma.project.delete({ where: { id, companyId } });
        res.json({ success: true, message: "Project deleted" });
    } catch (err) {
        console.error("Delete project error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ============================================
// MILESTONE MANAGEMENT
// ============================================

/**
 * Create a milestone for a project
 */
export const createMilestone = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { projectId } = req.params;
        const { name, description, percentage, amount, dueDate } = req.body;

        // Verify project belongs to company
        const project = await prisma.project.findFirst({
            where: { id: projectId, companyId }
        });

        if (!project) {
            return res.status(404).json({ success: false, message: "Project not found" });
        }

        // Get next sort order
        const lastMilestone = await prisma.projectMilestone.findFirst({
            where: { projectId },
            orderBy: { sortOrder: 'desc' }
        });

        const milestone = await prisma.projectMilestone.create({
            data: {
                projectId,
                name,
                description,
                percentage: percentage || 0,
                amount: amount || 0,
                dueDate: dueDate ? new Date(dueDate) : null,
                sortOrder: (lastMilestone?.sortOrder || 0) + 1
            }
        });

        res.status(201).json({ success: true, data: milestone });
    } catch (err) {
        console.error("Create milestone error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Update a milestone
 */
export const updateMilestone = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description, percentage, amount, status, dueDate, sortOrder } = req.body;

        const updateData = { name, description, percentage, amount, sortOrder };

        if (dueDate !== undefined) {
            updateData.dueDate = dueDate ? new Date(dueDate) : null;
        }

        if (status) {
            updateData.status = status;
            if (status === 'Completed' || status === 'Invoiced') {
                updateData.completedAt = new Date();
            }
        }

        const milestone = await prisma.projectMilestone.update({
            where: { id },
            data: updateData
        });

        res.json({ success: true, data: milestone });
    } catch (err) {
        console.error("Update milestone error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Delete a milestone
 */
export const deleteMilestone = async (req, res) => {
    try {
        const { id } = req.params;

        // Check if milestone has invoices
        const invoiceCount = await prisma.invoice.count({ where: { milestoneId: id } });
        if (invoiceCount > 0) {
            return res.status(400).json({
                success: false,
                message: `Cannot delete milestone with ${invoiceCount} invoices`
            });
        }

        await prisma.projectMilestone.delete({ where: { id } });
        res.json({ success: true, message: "Milestone deleted" });
    } catch (err) {
        console.error("Delete milestone error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Mark milestone as complete
 */
export const completeMilestone = async (req, res) => {
    try {
        const { id } = req.params;

        const milestone = await prisma.projectMilestone.update({
            where: { id },
            data: {
                status: 'Completed',
                completedAt: new Date()
            }
        });

        res.json({ success: true, data: milestone });
    } catch (err) {
        console.error("Complete milestone error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ============================================
// PROGRESS INVOICING
// ============================================

/**
 * Generate invoice for a milestone
 */
export const invoiceMilestone = async (req, res) => {
    try {
        const { companyId, userId } = req.context;
        const { milestoneId } = req.params;
        const { notes, dueDate } = req.body;

        // Get milestone with project and customer info
        const milestone = await prisma.projectMilestone.findFirst({
            where: { id: milestoneId },
            include: {
                project: {
                    include: {
                        customer: true
                    }
                }
            }
        });

        if (!milestone) {
            return res.status(404).json({ success: false, message: "Milestone not found" });
        }

        if (milestone.isInvoiced) {
            return res.status(400).json({ success: false, message: "Milestone already invoiced" });
        }

        // Generate invoice number
        const company = await prisma.company.findUnique({ where: { id: companyId } });
        const nextInvoiceNum = (company?.lastInvoiceNumber || 0) + 1;
        // Standardized invoice number format: INV-YEAR-XXX
        const invoiceNumber = `INV-${new Date().getFullYear()}-${String(nextInvoiceNum).padStart(3, '0')}`;

        // Create invoice for milestone
        const invoice = await prisma.$transaction(async (tx) => {
            // Update company invoice number
            await tx.company.update({
                where: { id: companyId },
                data: { lastInvoiceNumber: nextInvoiceNum }
            });

            // Create the invoice
            const newInvoice = await tx.invoice.create({
                data: {
                    companyId,
                    customerId: milestone.project.customerId,
                    invoiceNumber,
                    subTotal: milestone.amount,
                    totalAmount: milestone.amount,
                    notes: notes || `Invoice for milestone: ${milestone.name}`,
                    dueDate: dueDate ? new Date(dueDate) : undefined,
                    projectId: milestone.projectId,
                    milestoneId: milestone.id
                }
            });

            // Update milestone
            await tx.projectMilestone.update({
                where: { id: milestoneId },
                data: {
                    isInvoiced: true,
                    invoicedAmount: milestone.amount,
                    status: 'Invoiced'
                }
            });

            // Update project totals
            await tx.project.update({
                where: { id: milestone.projectId },
                data: {
                    totalBilled: { increment: milestone.amount }
                }
            });

            return newInvoice;
        });

        res.status(201).json({
            success: true,
            data: invoice,
            message: `Invoice ${invoiceNumber} created for milestone "${milestone.name}"`
        });
    } catch (err) {
        console.error("Invoice milestone error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get project billing summary
 */
export const getProjectBillingSummary = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const project = await prisma.project.findFirst({
            where: { id, companyId },
            include: {
                milestones: {
                    orderBy: { sortOrder: 'asc' }
                },
                invoices: {
                    select: {
                        id: true,
                        invoiceNumber: true,
                        totalAmount: true,
                        paidAmount: true,
                        status: true,
                        issueDate: true
                    }
                }
            }
        });

        if (!project) {
            return res.status(404).json({ success: false, message: "Project not found" });
        }

        const totalInvoiced = project.invoices.reduce((sum, i) => sum + i.totalAmount, 0);
        const totalPaid = project.invoices.reduce((sum, i) => sum + (i.paidAmount || 0), 0);
        const totalMilestoneValue = project.milestones.reduce((sum, m) => sum + m.amount, 0);

        res.json({
            success: true,
            data: {
                project: {
                    id: project.id,
                    name: project.name,
                    totalBudget: project.totalBudget
                },
                billing: {
                    totalMilestoneValue,
                    totalInvoiced,
                    totalPaid,
                    outstandingAmount: totalInvoiced - totalPaid,
                    remainingToBill: totalMilestoneValue - totalInvoiced
                },
                milestones: project.milestones.map(m => ({
                    id: m.id,
                    name: m.name,
                    amount: m.amount,
                    status: m.status,
                    isInvoiced: m.isInvoiced,
                    invoicedAmount: m.invoicedAmount
                })),
                invoices: project.invoices
            }
        });
    } catch (err) {
        console.error("Project billing summary error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    getAllProjects,
    getProjectById,
    createProject,
    updateProject,
    deleteProject,
    createMilestone,
    updateMilestone,
    deleteMilestone,
    completeMilestone,
    invoiceMilestone,
    getProjectBillingSummary
};
