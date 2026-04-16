import { asyncHandler } from '../../utils/admin/helpers.js';
import prisma from '../../utils/prisma.js';
import { getPresignedUrl } from '../../utils/media/mediaUploadService.js';
import { hashPassword } from '../../common/utils/hashUtils.js';
import { userToken } from '../../common/utils/jwtUtils.js';

/**
 * Company Management Controller for Admin Dashboard
 */
class CompanyController {
    /**
     * Get all companies with user/employee counts
     * GET /api/admin/companies
     */
    getAllCompanies = asyncHandler(async (req, res) => {
        const { page = 1, limit = 20, search, status } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Build where clause
        const where = {};
        if (search) {
            where.name = { contains: search, mode: 'insensitive' };
        }

        // Get companies with counts
        const companies = await prisma.company.findMany({
            where,
            skip,
            take: parseInt(limit),
            include: {
                _count: {
                    select: {
                        users: true,
                        employees: true,
                        teams: true,
                        invoices: true,
                        purchaseOrders: true,
                    },
                },
                subscription: {
                    include: {
                        plan: {
                            select: {
                                name: true,
                                planType: true,
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        const total = await prisma.company.count({ where });

        // Transform data
        const data = await Promise.all(companies.map(async company => ({
            id: company.id,
            name: company.name,
            email: company.email,
            phone: company.phone,
            createdAt: company.createdAt,
            logoUrl: company.logoUrl ? await getPresignedUrl(company.logoUrl) : null,
            bannerUrl: company.bannerUrl ? await getPresignedUrl(company.bannerUrl) : null,
            userCount: company._count.users,
            employeeCount: company._count.employees,
            teamCount: company._count.teams,
            invoiceCount: company._count.invoices,
            poCount: company._count.purchaseOrders,
            subscription: company.subscription ? {
                id: company.subscription.id,
                status: company.subscription.status,
                planName: company.subscription.plan?.name,
                planType: company.subscription.plan?.planType,
                currentPeriodEnd: company.subscription.currentPeriodEnd,
            } : null,
        })));

        return res.json({
            success: true,
            data,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit)),
            },
        });
    });

    /**
     * Get companies on trial plans
     * GET /api/admin/companies/trial
     */
    getTrialCompanies = asyncHandler(async (req, res) => {
        const { page = 1, limit = 20 } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const companies = await prisma.company.findMany({
            where: {
                subscription: {
                    plan: {
                        planType: 'FreeTrial',
                    },
                },
            },
            skip,
            take: parseInt(limit),
            include: {
                _count: {
                    select: {
                        users: true,
                        employees: true,
                        invoices: true,
                        purchaseOrders: true,
                    },
                },
                subscription: {
                    include: {
                        plan: { select: { name: true, planType: true } },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        const total = await prisma.company.count({
            where: {
                subscription: {
                    plan: { planType: 'FreeTrial' },
                },
            },
        });

        const data = await Promise.all(companies.map(async company => ({
            id: company.id,
            name: company.name,
            email: company.email,
            createdAt: company.createdAt,
            logoUrl: company.logoUrl ? await getPresignedUrl(company.logoUrl) : null,
            userCount: company._count.users,
            employeeCount: company._count.employees,
            invoiceCount: company._count.invoices,
            poCount: company._count.purchaseOrders,
            subscription: company.subscription ? {
                status: company.subscription.status,
                planName: company.subscription.plan?.name,
                currentPeriodEnd: company.subscription.currentPeriodEnd,
            } : null,
        })));

        return res.json({
            success: true,
            data,
            pagination: { page: parseInt(page), limit: parseInt(limit), total },
        });
    });

    /**
     * Get companies on paid plans
     * GET /api/admin/companies/paid
     */
    getPaidCompanies = asyncHandler(async (req, res) => {
        const { page = 1, limit = 20 } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const companies = await prisma.company.findMany({
            where: {
                subscription: {
                    plan: {
                        planType: { in: ['Monthly', 'Annual', 'Enterprise'] },
                    },
                },
            },
            skip,
            take: parseInt(limit),
            include: {
                _count: {
                    select: {
                        users: true,
                        employees: true,
                        invoices: true,
                        purchaseOrders: true,
                    },
                },
                subscription: {
                    include: {
                        plan: { select: { name: true, planType: true, price: true } },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        const total = await prisma.company.count({
            where: {
                subscription: {
                    plan: { planType: { in: ['Monthly', 'Annual', 'Enterprise'] } },
                },
            },
        });

        const data = await Promise.all(companies.map(async company => ({
            id: company.id,
            name: company.name,
            email: company.email,
            createdAt: company.createdAt,
            logoUrl: company.logoUrl ? await getPresignedUrl(company.logoUrl) : null,
            userCount: company._count.users,
            employeeCount: company._count.employees,
            invoiceCount: company._count.invoices,
            poCount: company._count.purchaseOrders,
            subscription: company.subscription ? {
                status: company.subscription.status,
                planName: company.subscription.plan?.name,
                planType: company.subscription.plan?.planType,
                price: company.subscription.plan?.price,
                currentPeriodEnd: company.subscription.currentPeriodEnd,
            } : null,
        })));

        return res.json({
            success: true,
            data,
            pagination: { page: parseInt(page), limit: parseInt(limit), total },
        });
    });



    /**
     * Get company by ID with full details
     * GET /api/admin/companies/:id
     */
    getCompanyById = asyncHandler(async (req, res) => {
        const { id } = req.params;

        const company = await prisma.company.findUnique({
            where: { id },
            include: {
                _count: {
                    select: {
                        users: true,
                        employees: true,
                        teams: true,
                        invoices: true,
                        customers: true,
                        items: true,
                        purchaseOrders: true,
                    },
                },
                subscription: {
                    include: {
                        plan: true,
                    },
                },
                users: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        createdAt: true,
                    },
                },
                employees: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        createdAt: true,
                    },
                    take: 10,
                },
            },
        });

        if (!company) {
            return res.status(404).json({
                success: false,
                message: 'Company not found',
            });
        }

        // Generate pre-signed URL for logo if it exists
        if (company.logoUrl) {
            company.logoUrl = await getPresignedUrl(company.logoUrl);
        }
        if (company.bannerUrl) {
            company.bannerUrl = await getPresignedUrl(company.bannerUrl);
        }

        return res.json({
            success: true,
            data: {
                ...company,
                stats: {
                    userCount: company._count.users,
                    employeeCount: company._count.employees,
                    teamCount: company._count.teams,
                    invoiceCount: company._count.invoices,
                    customerCount: company._count.customers,
                    productCount: company._count.items,
                    poCount: company._count.purchaseOrders,
                },
            },
        });
    });

    /**
     * Get users of a specific company (Admin)
     * GET /api/admin/companies/:id/users
     */
    getCompanyUsers = asyncHandler(async (req, res) => {
        const { id } = req.params;

        const companyUsers = await prisma.companyUser.findMany({
            where: { companyId: id },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        createdAt: true,
                    },
                },
            },
        });

        const data = companyUsers.map(cu => ({
            id: cu.user.id,
            name: cu.user.name,
            email: cu.user.email,
            role: cu.role,
            joinedAt: cu.createdAt,
        }));

        return res.json({
            success: true,
            data,
        });
    });

    /**
     * Add a user to a company (Admin)
     * POST /api/admin/companies/:id/users
     */
    addUserToCompany = asyncHandler(async (req, res) => {
        const { id: companyId } = req.params;
        const { userId, role = 'member' } = req.body;

        if (!userId) {
            return res.status(400).json({ success: false, message: 'User ID is required' });
        }

        const existing = await prisma.companyUser.findUnique({
            where: { userId_companyId: { userId, companyId } },
        });

        if (existing) {
            return res.status(400).json({ success: false, message: 'User is already a member of this company' });
        }

        const companyUser = await prisma.companyUser.create({
            data: {
                userId,
                companyId,
                role,
            },
        });

        return res.status(201).json({
            success: true,
            message: 'User added to company successfully',
            data: companyUser,
        });
    });

    /**
     * Update a user's role in a company (Admin)
     * PUT /api/admin/companies/:id/users/:userId
     */
    updateCompanyUserRole = asyncHandler(async (req, res) => {
        const { id: companyId, userId } = req.params;
        const { role } = req.body;

        if (!role) {
            return res.status(400).json({ success: false, message: 'Role is required' });
        }

        const companyUser = await prisma.companyUser.update({
            where: { userId_companyId: { userId, companyId } },
            data: { role },
        });

        return res.json({
            success: true,
            message: 'User role updated successfully',
            data: companyUser,
        });
    });

    /**
     * Remove a user from a company (Admin)
     * DELETE /api/admin/companies/:id/users/:userId
     */
    removeUserFromCompany = asyncHandler(async (req, res) => {
        const { id: companyId, userId } = req.params;

        // Check if it's the only admin/user
        const count = await prisma.companyUser.count({ where: { companyId } });
        if (count <= 1) {
            return res.status(400).json({
                success: false,
                message: 'Cannot remove the only user from a company. Delete the company instead.',
            });
        }

        await prisma.companyUser.delete({
            where: { userId_companyId: { userId, companyId } },
        });

        return res.json({
            success: true,
            message: 'User removed from company successfully',
        });
    });

    /**
     * Update company details (Admin)
     * PUT /api/admin/companies/:id
     */
    updateCompany = asyncHandler(async (req, res) => {
        const { id } = req.params;
        const updateData = req.body;

        // Prevent updating sensitive fields via this endpoint if necessary
        delete updateData.id;
        delete updateData.createdById;
        delete updateData.createdAt;
        delete updateData.updatedAt;

        const company = await prisma.company.findUnique({
            where: { id },
        });

        if (!company) {
            return res.status(404).json({
                success: false,
                message: 'Company not found',
            });
        }

        const updatedCompany = await prisma.company.update({
            where: { id },
            data: updateData,
        });

        return res.json({
            success: true,
            message: `Company "${updatedCompany.name}" updated successfully`,
            data: updatedCompany,
        });
    });

    /**
     * Get dashboard stats for admin
     * GET /api/admin/companies/stats
     */
    getCompanyStats = asyncHandler(async (req, res) => {
        const [
            totalCompanies,
            totalUsers,
            totalEmployees,
            trialCompanies,
            paidCompanies,
            activeSubscriptions,
        ] = await Promise.all([
            prisma.company.count(),
            prisma.user.count(),
            prisma.employee.count(),
            prisma.company.count({
                where: { subscription: { plan: { planType: 'FreeTrial' } } },
            }),
            prisma.company.count({
                where: { subscription: { plan: { planType: { in: ['Monthly', 'Annual', 'Enterprise'] } } } },
            }),
            prisma.subscription.count({ where: { status: 'Active' } }),
        ]);

        return res.json({
            success: true,
            data: {
                totalCompanies,
                totalUsers,
                totalEmployees,
                trialCompanies,
                paidCompanies,
                activeSubscriptions,
            },
        });
    });

    /**
     * Impersonate a user (SuperAdmin only)
     * POST /api/admin/users/:id/impersonate
     */
    impersonateUser = asyncHandler(async (req, res) => {
        const { id } = req.params;

        // Requirement: Only SuperAdmin can impersonate
        if (req.admin?.role !== 'SuperAdmin') {
            return res.status(403).json({
                success: false,
                message: 'Only SuperAdmin can impersonate users',
            });
        }

        const user = await prisma.user.findUnique({
            where: { id },
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        const { accessToken, refreshToken } = userToken(user);

        // Log impersonation event
        await prisma.auditLog.create({
            data: {
                userId: req.admin.adminId,
                action: 'IMPERSONATE_USER',
                resource: 'USER',
                resourceId: id,
                status: 'SUCCESS',
                metadata: {
                    adminEmail: req.admin.email,
                    userEmail: user.email,
                },
                companyId: user.activeCompanyId || undefined,
            },
        });

        return res.json({
            success: true,
            message: `Now impersonating user "${user.name}"`,
            data: {
                accessToken,
                refreshToken,
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    activeCompanyId: user.activeCompanyId,
                },
            },
        });
    });

    /**
     * Get all users across all companies
     * GET /api/admin/users
     */
    getAllUsers = asyncHandler(async (req, res) => {
        const { page = 1, limit = 50, search } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Build where clause
        const where = {};
        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
            ];
        }

        const users = await prisma.user.findMany({
            where,
            skip,
            take: parseInt(limit),
            include: {
                companies: {
                    include: {
                        company: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        const total = await prisma.user.count({ where });

        // Transform data to include company names
        const data = users.map(user => ({
            id: user.id,
            name: user.name,
            email: user.email,
            createdAt: user.createdAt,
            companyCount: user.companies.length,
            companies: user.companies.map(cu => ({
                id: cu.company.id,
                name: cu.company.name,
                role: cu.role,
            })),
            primaryCompany: user.companies[0]?.company?.name || 'N/A',
        }));

        return res.json({
            success: true,
            data,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit)),
            },
        });
    });

    /**
     * Get all employees across all companies
     * GET /api/admin/employees
     */
    getAllEmployees = asyncHandler(async (req, res) => {
        const { page = 1, limit = 50, search } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Build where clause
        const where = {};
        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
            ];
        }

        const employees = await prisma.employee.findMany({
            where,
            skip,
            take: parseInt(limit),
            include: {
                company: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                teamMembers: {
                    include: {
                        team: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                    take: 3,
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        const total = await prisma.employee.count({ where });

        // Transform data
        const data = await Promise.all(employees.map(async emp => ({
            id: emp.id,
            name: emp.name,
            email: emp.email,
            employeeId: emp.employeeId,
            createdAt: emp.createdAt,
            profileImageUrl: emp.profileImageUrl ? await getPresignedUrl(emp.profileImageUrl) : null,
            companyId: emp.company?.id,
            companyName: emp.company?.name || 'N/A',
            teams: emp.teamMembers.map(t => t.team?.name).filter(Boolean),
            teamCount: emp.teamMembers.length,
        })));

        return res.json({
            success: true,
            data,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit)),
            },
        });
    });

    /**
     * Delete a company and all related data
     * DELETE /api/admin/companies/:id
     */
    deleteCompany = asyncHandler(async (req, res) => {
        const { id } = req.params;

        // Check if company exists
        const company = await prisma.company.findUnique({
            where: { id },
            include: {
                _count: {
                    select: { users: true, employees: true, invoices: true },
                },
            },
        });

        if (!company) {
            return res.status(404).json({
                success: false,
                message: 'Company not found',
            });
        }

        // Delete in correct order to handle foreign key constraints
        await prisma.$transaction(async (tx) => {
            // PHASE 1: Logistics & Inventory (Dependent on Orders/Invoices/Items)
            await tx.shipment.deleteMany({ where: { companyId: id } });
            await tx.goodsReceipt.deleteMany({ where: { companyId: id } });
            await tx.deliveryNote.deleteMany({ where: { companyId: id } });
            await tx.returnRequest.deleteMany({ where: { companyId: id } });
            await tx.stockMovement.deleteMany({ where: { companyId: id } });
            await tx.batchInventory.deleteMany({ where: { companyId: id } });
            await tx.serialNumber.deleteMany({ where: { companyId: id } });

            // PHASE 2: Financial Transactions (Dependent on Invoices/POs)
            await tx.payment.deleteMany({ where: { companyId: id } });
            await tx.vendorPayment.deleteMany({ where: { companyId: id } });

            // PHASE 3: Orders, Invoices & Credits
            await tx.invoice.deleteMany({ where: { companyId: id } });
            await tx.recurringInvoice.deleteMany({ where: { companyId: id } });
            await tx.salesOrder.deleteMany({ where: { companyId: id } });
            await tx.purchaseOrder.deleteMany({ where: { companyId: id } });
            await tx.estimate.deleteMany({ where: { companyId: id } });
            await tx.creditNote.deleteMany({ where: { companyId: id } });
            await tx.vendorBillSubmission.deleteMany({ where: { companyId: id } });
            await tx.vendorCredit.deleteMany({ where: { companyId: id } });

            // PHASE 4: Customer/Vendor Interactions
            await tx.customerInsight.deleteMany({ where: { companyId: id } });
            await tx.customerPortalAccess.deleteMany({ where: { companyId: id } });
            await tx.customerNotification.deleteMany({ where: { companyId: id } });
            await tx.customerUploadedDocument.deleteMany({ where: { companyId: id } });
            await tx.customerTicket.deleteMany({ where: { companyId: id } });
            await tx.customerContract.deleteMany({ where: { companyId: id } });
            await tx.vendorRating.deleteMany({ where: { companyId: id } });
            await tx.vendorContract.deleteMany({ where: { companyId: id } });
            await tx.vendorPortalAccess.deleteMany({ where: { companyId: id } });
            await tx.vendorNotification.deleteMany({ where: { companyId: id } });
            await tx.vendorUploadedDocument.deleteMany({ where: { companyId: id } });
            await tx.vendorInsight.deleteMany({ where: { companyId: id } });

            // PHASE 5: Expenses, Budgets & Time Tracking
            await tx.expense.deleteMany({ where: { companyId: id } });
            await tx.expenseCategory.deleteMany({ where: { companyId: id } });
            await tx.budget.deleteMany({ where: { companyId: id } });
            await tx.timeEntry.deleteMany({ where: { companyId: id } });
            await tx.timesheet.deleteMany({ where: { companyId: id } });

            // PHASE 6: Master Data & Accounting
            await tx.customer.deleteMany({ where: { companyId: id } });
            await tx.vendor.deleteMany({ where: { companyId: id } });
            await tx.vendorCategory.deleteMany({ where: { companyId: id } });
            await tx.item.deleteMany({ where: { companyId: id } });
            await tx.warehouse.deleteMany({ where: { companyId: id } });
            await tx.fixedAsset.deleteMany({ where: { companyId: id } });
            await tx.journalEntry.deleteMany({ where: { companyId: id } });
            await tx.account.deleteMany({ where: { companyId: id } });
            await tx.transaction.deleteMany({ where: { companyId: id } });
            await tx.bankTransaction.deleteMany({ where: { bankAccount: { companyId: id } } });
            await tx.bankAccount.deleteMany({ where: { companyId: id } });
            await tx.bankRule.deleteMany({ where: { companyId: id } });
            await tx.productCategory.deleteMany({ where: { companyId: id } });
            await tx.productUnit.deleteMany({ where: { companyId: id } });
            await tx.project.deleteMany({ where: { companyId: id } });

            // PHASE 7: Infrastructure & Team
            await tx.teamPermission.deleteMany({ where: { team: { companyId: id } } });
            await tx.teamMember.deleteMany({ where: { team: { companyId: id } } });
            await tx.team.deleteMany({ where: { companyId: id } });
            await tx.employeeSession.deleteMany({ where: { companyId: id } });
            await tx.employee.deleteMany({ where: { companyId: id } });
            await tx.role.deleteMany({ where: { companyId: id } });

            // PHASE 8: Metadata, Logs & AI
            await tx.chatMemory.deleteMany({ where: { companyId: id } });
            await tx.chatbotConfig.deleteMany({ where: { companyId: id } });
            await tx.gSTReport.deleteMany({ where: { companyId: id } });
            await tx.auditLog.deleteMany({ where: { companyId: id } });
            await tx.dailyWorkDigest.deleteMany({ where: { companyId: id } });
            await tx.aIIntent.deleteMany({ where: { companyId: id } });
            await tx.notification.deleteMany({ where: { companyId: id } });
            await tx.notificationPreference.deleteMany({ where: { companyId: id } });
            await tx.reminderAutomationConfig.deleteMany({ where: { companyId: id } });
            await tx.workflow.deleteMany({ where: { companyId: id } });
            await tx.customReport.deleteMany({ where: { companyId: id } });
            await tx.iPWhitelist.deleteMany({ where: { companyId: id } });
            await tx.reportingPreference.deleteMany({ where: { companyId: id } });
            await tx.reportSnapshot.deleteMany({ where: { companyId: id } });
            await tx.emailTemplate.deleteMany({ where: { companyId: id } });
            await tx.approvalRule.deleteMany({ where: { companyId: id } });
            await tx.knowledgeBase.deleteMany({ where: { companyId: id } });

            // PHASE 9: SaaS Relations & Final Deletion
            await tx.reconciliationPattern.deleteMany({ where: { companyId: id } });
            await tx.forecast.deleteMany({ where: { companyId: id } });
            await tx.reminderPlan.deleteMany({ where: { companyId: id } });
            await tx.aAConsent.deleteMany({ where: { companyId: id } });

            await tx.subscriptionHistory.deleteMany({ where: { subscription: { companyId: id } } });
            await tx.subscriptionInvoice.deleteMany({ where: { subscription: { companyId: id } } });
            await tx.subscription.deleteMany({ where: { companyId: id } });
            await tx.companyUser.deleteMany({ where: { companyId: id } });

            // Finally delete the company
            await tx.company.delete({ where: { id } });
        });

        return res.json({
            success: true,
            message: `Company "${company.name}" and all related data deleted successfully`,
        });
    });

    /**
     * Delete a user
     * DELETE /api/admin/users/:id
     */
    deleteUser = asyncHandler(async (req, res) => {
        const { id } = req.params;

        const user = await prisma.user.findUnique({
            where: { id },
            include: {
                companies: true,
            },
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        await prisma.$transaction(async (tx) => {
            // Get all companies created by this user
            const userCompanies = await tx.company.findMany({
                where: { createdById: id },
                select: { id: true }
            });
            const companyIds = userCompanies.map(c => c.id);

            // For each company created by this user, delete all related data
            for (const companyId of companyIds) {
                // PHASE 1: Logistics & Inventory (Dependent on Orders/Invoices/Items)
                await tx.shipment.deleteMany({ where: { companyId } });
                await tx.goodsReceipt.deleteMany({ where: { companyId } });
                await tx.deliveryNote.deleteMany({ where: { companyId } });
                await tx.returnRequest.deleteMany({ where: { companyId } });
                await tx.stockMovement.deleteMany({ where: { companyId } });
                await tx.batchInventory.deleteMany({ where: { companyId } });
                await tx.serialNumber.deleteMany({ where: { companyId } });

                // PHASE 2: Financial Transactions (Dependent on Invoices/POs)
                await tx.payment.deleteMany({ where: { companyId } });
                await tx.vendorPayment.deleteMany({ where: { companyId } });

                // PHASE 3: Orders, Invoices & Credits
                await tx.invoice.deleteMany({ where: { companyId } });
                await tx.recurringInvoice.deleteMany({ where: { companyId } });
                await tx.salesOrder.deleteMany({ where: { companyId } });
                await tx.purchaseOrder.deleteMany({ where: { companyId } });
                await tx.estimate.deleteMany({ where: { companyId } });
                await tx.creditNote.deleteMany({ where: { companyId } });
                await tx.vendorBillSubmission.deleteMany({ where: { companyId } });
                await tx.vendorCredit.deleteMany({ where: { companyId } });

                // PHASE 4: Customer/Vendor Interactions
                await tx.customerInsight.deleteMany({ where: { companyId } });
                await tx.customerPortalAccess.deleteMany({ where: { companyId } });
                await tx.customerNotification.deleteMany({ where: { companyId } });
                await tx.customerUploadedDocument.deleteMany({ where: { companyId } });
                await tx.customerTicket.deleteMany({ where: { companyId } });
                await tx.customerContract.deleteMany({ where: { companyId } });
                await tx.vendorRating.deleteMany({ where: { companyId } });
                await tx.vendorContract.deleteMany({ where: { companyId } });
                await tx.vendorPortalAccess.deleteMany({ where: { companyId } });
                await tx.vendorNotification.deleteMany({ where: { companyId } });
                await tx.vendorUploadedDocument.deleteMany({ where: { companyId } });
                await tx.vendorInsight.deleteMany({ where: { companyId } });

                // PHASE 5: Expenses, Budgets & Time Tracking
                await tx.expense.deleteMany({ where: { companyId } });
                await tx.expenseCategory.deleteMany({ where: { companyId } });
                await tx.budget.deleteMany({ where: { companyId } });
                await tx.timeEntry.deleteMany({ where: { companyId } });
                await tx.timesheet.deleteMany({ where: { companyId } });

                // PHASE 6: Master Data & Accounting
                await tx.customer.deleteMany({ where: { companyId } });
                await tx.vendor.deleteMany({ where: { companyId } });
                await tx.vendorCategory.deleteMany({ where: { companyId } });
                await tx.item.deleteMany({ where: { companyId } });
                await tx.warehouse.deleteMany({ where: { companyId } });
                await tx.fixedAsset.deleteMany({ where: { companyId } });
                await tx.journalEntry.deleteMany({ where: { companyId } });
                await tx.account.deleteMany({ where: { companyId } });
                await tx.transaction.deleteMany({ where: { companyId } });
                await tx.bankTransaction.deleteMany({ where: { bankAccount: { companyId } } });
                await tx.bankAccount.deleteMany({ where: { companyId } });
                await tx.bankRule.deleteMany({ where: { companyId } });
                await tx.productCategory.deleteMany({ where: { companyId } });
                await tx.productUnit.deleteMany({ where: { companyId } });
                await tx.project.deleteMany({ where: { companyId } });

                // PHASE 7: Infrastructure & Team
                await tx.teamPermission.deleteMany({ where: { team: { companyId } } });
                await tx.teamMember.deleteMany({ where: { team: { companyId } } });
                await tx.team.deleteMany({ where: { companyId } });
                await tx.employeeSession.deleteMany({ where: { companyId } });
                await tx.employee.deleteMany({ where: { companyId } });
                await tx.role.deleteMany({ where: { companyId } });

                // PHASE 8: Metadata, Logs & AI
                await tx.chatMemory.deleteMany({ where: { companyId } });
                await tx.chatbotConfig.deleteMany({ where: { companyId } });
                await tx.gSTReport.deleteMany({ where: { companyId } });
                await tx.auditLog.deleteMany({ where: { companyId } });
                await tx.dailyWorkDigest.deleteMany({ where: { companyId } });
                await tx.aIIntent.deleteMany({ where: { companyId } });
                await tx.notification.deleteMany({ where: { companyId } });
                await tx.notificationPreference.deleteMany({ where: { companyId } });
                await tx.reminderAutomationConfig.deleteMany({ where: { companyId } });
                await tx.workflow.deleteMany({ where: { companyId } });
                await tx.customReport.deleteMany({ where: { companyId } });
                await tx.iPWhitelist.deleteMany({ where: { companyId } });
                await tx.reportingPreference.deleteMany({ where: { companyId } });
                await tx.reportSnapshot.deleteMany({ where: { companyId } });
                await tx.emailTemplate.deleteMany({ where: { companyId } });
                await tx.approvalRule.deleteMany({ where: { companyId } });
                await tx.knowledgeBase.deleteMany({ where: { companyId } });

                // PHASE 9: SaaS Relations & Final Deletion
                await tx.reconciliationPattern.deleteMany({ where: { companyId } });
                await tx.forecast.deleteMany({ where: { companyId } });
                await tx.reminderPlan.deleteMany({ where: { companyId } });
                await tx.aAConsent.deleteMany({ where: { companyId } });

                await tx.subscriptionHistory.deleteMany({ where: { subscription: { companyId } } });
                await tx.subscriptionInvoice.deleteMany({ where: { subscription: { companyId } } });
                await tx.subscription.deleteMany({ where: { companyId } });
                await tx.companyUser.deleteMany({ where: { companyId } });

                // Delete the company
                await tx.company.delete({ where: { id: companyId } });
            }

            // Remove from all companies (as member, not creator)
            await tx.companyUser.deleteMany({ where: { userId: id } });

            // Delete the user
            await tx.user.delete({ where: { id } });
        });

        return res.json({
            success: true,
            message: `User "${user.name}" and all associated companies/data deleted successfully`,
        });
    });

    /**
     * Reset a user's password (Admin)
     * POST /api/admin/users/:id/reset-password
     */
    resetUserPassword = asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { password } = req.body;

        if (!password || password.length < 6) {
            return res.status(400).json({
                success: false,
                message: 'Password is required and must be at least 6 characters',
            });
        }

        const user = await prisma.user.findUnique({ where: { id } });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        const hashedPassword = await hashPassword(password);

        await prisma.user.update({
            where: { id },
            data: { password: hashedPassword },
        });

        // Log reset event
        await prisma.auditLog.create({
            data: {
                userId: req.admin.adminId,
                action: 'RESET_USER_PASSWORD',
                resource: 'USER',
                resourceId: id,
                status: 'SUCCESS',
                metadata: {
                    adminEmail: req.admin.email,
                    userEmail: user.email,
                },
            },
        });

        return res.json({
            success: true,
            message: `Password for user "${user.name}" reset successfully`,
        });
    });

    /**
     * Delete an employee
     * DELETE /api/admin/employees/:id
     */
    deleteEmployee = asyncHandler(async (req, res) => {
        const { id } = req.params;

        const employee = await prisma.employee.findUnique({
            where: { id },
        });

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: 'Employee not found',
            });
        }

        await prisma.$transaction(async (tx) => {
            // Remove from all teams
            await tx.teamMember.deleteMany({ where: { employeeId: id } });

            // Delete the employee
            await tx.employee.delete({ where: { id } });
        });

        return res.json({
            success: true,
            message: `Employee "${employee.name}" deleted successfully`,
        });
    });

    /**
     * Get all teams across all companies
     * GET /api/admin/teams
     */
    getAllTeams = asyncHandler(async (req, res) => {
        const { page = 1, limit = 50, search } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Build where clause
        const where = {};
        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
            ];
        }

        const teams = await prisma.team.findMany({
            where,
            skip,
            take: parseInt(limit),
            include: {
                company: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                _count: {
                    select: {
                        members: true,
                    },
                },
                creator: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        const total = await prisma.team.count({ where });

        // Transform data
        const data = teams.map(team => ({
            id: team.id,
            name: team.name,
            description: team.description,
            createdAt: team.createdAt,
            companyId: team.company?.id,
            companyName: team.company?.name || 'N/A',
            memberCount: team._count.members,
            createdBy: team.creator?.name || 'N/A',
        }));

        return res.json({
            success: true,
            data,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit)),
            },
        });
    });

    /**
     * Create a team for a company (Admin)
     * POST /api/admin/teams
     */
    createTeam = asyncHandler(async (req, res) => {
        const { companyId, name, description } = req.body;

        if (!companyId || !name) {
            return res.status(400).json({
                success: false,
                message: 'Company ID and team name are required',
            });
        }

        // Check company exists
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            include: {
                users: {
                    take: 1,
                    orderBy: { createdAt: 'asc' },
                },
            },
        });

        if (!company) {
            return res.status(404).json({
                success: false,
                message: 'Company not found',
            });
        }

        // Use first user as creator or fall back to admin
        const creatorId = company.users[0]?.userId;
        if (!creatorId) {
            return res.status(400).json({
                success: false,
                message: 'Company has no users to assign as team creator',
            });
        }

        const team = await prisma.team.create({
            data: {
                companyId,
                name,
                description: description || '',
                createdById: creatorId,
            },
            include: {
                company: {
                    select: { id: true, name: true },
                },
            },
        });

        return res.status(201).json({
            success: true,
            message: `Team "${name}" created successfully`,
            data: team,
        });
    });

    /**
     * Delete a team
     * DELETE /api/admin/teams/:id
     */
    deleteTeam = asyncHandler(async (req, res) => {
        const { id } = req.params;

        const team = await prisma.team.findUnique({
            where: { id },
            include: {
                company: { select: { name: true } },
            },
        });

        if (!team) {
            return res.status(404).json({
                success: false,
                message: 'Team not found',
            });
        }

        await prisma.$transaction(async (tx) => {
            // Delete team members first
            await tx.teamMember.deleteMany({ where: { teamId: id } });

            // Delete team permissions
            await tx.teamPermission.deleteMany({ where: { teamId: id } });

            // Delete the team
            await tx.team.delete({ where: { id } });
        });

        return res.json({
            success: true,
            message: `Team "${team.name}" deleted successfully`,
        });
    });
}

export default new CompanyController();
