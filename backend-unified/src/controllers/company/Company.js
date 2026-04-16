
import prisma from "../../utils/prisma.js";
import { getPresignedUrl } from "../../utils/media/mediaUploadService.js";
import { doubleEntryService } from "../../services/accounting/doubleEntryService.js";



export const createCompany = async (req, res) => {
  try {
    const {
      name,
      legalName,
      displayName,
      email,
      phone,
      website,

      // Address
      addressLine1,
      addressLine2,
      city,
      state,
      zipcode,
      country,

      // Tax
      gstin,
      pan,
      cin,
      tan,
      placeOfSupply,

      // Branding
      logoUrl,
      signatureUrl,

      // Bank
      bankName,
      accountNumber,
      ifscCode,
      accountHolder,
      upiId,

      // Accounting
      baseCurrency,
      fyStartMonth,
      enableGst,
      enableTds,

      // Business
      industryType
    } = req.body;

    const { userId } = req.auth

    const company = await prisma.company.create({
      data: {
        name,
        legalName,
        displayName,
        email,
        phone,
        website,

        // Address
        addressLine1,
        addressLine2,
        city,
        state,
        zipcode,
        country,

        // Tax
        gstin,
        pan,
        cin,
        tan,
        placeOfSupply,

        // Branding
        logoUrl,
        signatureUrl,

        // Bank
        bankName,
        accountNumber,
        ifscCode,
        accountHolder,
        upiId,

        // Accounting settings
        baseCurrency: baseCurrency || "INR",
        fyStartMonth: fyStartMonth || 4,
        enableGst: enableGst ?? true,
        enableTds: enableTds ?? false,

        // Business
        industryType,

        // Relations
        createdById: userId,
        users: { create: { userId } }, // auto add creator
      },
    });

    // Set active company
    await prisma.user.update({
      where: { id: userId },
      data: { activeCompanyId: company.id },
    });

    // Initialize Chart of Accounts automatically
    try {
      await doubleEntryService.initializeChartOfAccounts(company.id);

      // Initialize Reporting Preferences (Root Cause Fix: avoid upsert fallbacks)
      await prisma.reportingPreference.create({
        data: {
          companyId: company.id,
          ltvVipThreshold: 100000,
          ltvPremiumThreshold: 50000,
          ltvRegularThreshold: 10000,
          reliabilityScoreDeduction: 5,
          supplyRiskBaseline: 0.2,
          agingBuckets: [30, 60, 90]
        }
      });
    } catch (initErr) {
      console.error(`Failed to initialize settings for company ${company.id}:`, initErr);
      // We don't fail the entire request if initialization fails, but it's important to log
    }

    if (company.logoUrl) {
      company.logoUrl = await getPresignedUrl(company.logoUrl);
    }
    if (company.bannerUrl) {
      company.bannerUrl = await getPresignedUrl(company.bannerUrl);
    }

    res.status(201).json({ success: true, company });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


export const updateCompany = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { userId } = req.auth;

    // Only members can update
    const membership = await prisma.companyUser.findUnique({
      where: { userId_companyId: { userId, companyId } },
    });

    if (!membership)
      return res.status(403).json({ success: false, message: "No access" });

    const updated = await prisma.company.update({
      where: { id: companyId },
      data: { ...req.body },  // Accept all fields from body directly
    });

    if (updated.logoUrl) {
      updated.logoUrl = await getPresignedUrl(updated.logoUrl);
    }
    if (updated.bannerUrl) {
      updated.bannerUrl = await getPresignedUrl(updated.bannerUrl);
    }

    res.json({ success: true, company: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


/*
|--------------------------------------------------------------------------
| GET SINGLE COMPANY BY ID
|--------------------------------------------------------------------------
*/
// export const getCompanyById = async (req, res) => {
//   try {
//     const { companyId } = req.params;


//     const company = await prisma.company.findFirst({
//       where: {
//         id: companyId,
//         users: { some: { userId } }, // ensure user has access
//       },
//     });

//     if (!company) {
//       return res.status(404).json({
//         success: false,
//         message: "Company not found or access denied",
//       });
//     }

//     res.json({ success: true, company });
//   } catch (err) {
//     res.status(500).json({ success: false, message: err.message });
//   }
// };

export const getCompanyById = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { userId } = req.auth;

    const company = await prisma.company.findFirst({
      where: {
        id: companyId,
        users: { some: { userId } },
      },
    });

    if (!company)
      return res.status(404).json({ success: false, message: "Company not found or access denied" });

    if (company.logoUrl) {
      company.logoUrl = await getPresignedUrl(company.logoUrl);
    }

    res.json({ success: true, company });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


/*
|--------------------------------------------------------------------------
| DELETE COMPANY
|--------------------------------------------------------------------------
| Only creator can delete OR add a role check if needed.
*/
export const deleteCompany = async (req, res) => {
  try {
    const { companyId } = req.params;
    const { userId } = req.auth;

    // Check if user is creator
    const company = await prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company not found",
      });
    }

    if (company.createdById !== userId) {
      return res.status(403).json({
        success: false,
        message: "Only company creator can delete this company",
      });
    }

    // Delete relations first
    await prisma.companyUser.deleteMany({
      where: { companyId },
    });

    // Delete company
    await prisma.company.delete({
      where: { id: companyId },
    });

    res.json({
      success: true,
      message: "Company deleted successfully",
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};



// List all companies for user
export const listCompanies = async (req, res) => {
  try {
    const { userId } = req.auth;
    const companies = await prisma.company.findMany({
      where: { users: { some: { userId } } },
    });

    const companiesWithUrl = await Promise.all(companies.map(async (company) => {
      if (company.logoUrl) {
        company.logoUrl = await getPresignedUrl(company.logoUrl);
      }
      if (company.bannerUrl) {
        company.bannerUrl = await getPresignedUrl(company.bannerUrl);
      }
      return company;
    }));

    res.json({ success: true, companies: companiesWithUrl });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Switch active company
export const switchCompany = async (req, res) => {
  try {
    const { companyId } = req.body;
    const { userId } = req.auth;

    const membership = await prisma.companyUser.findUnique({
      where: { userId_companyId: { userId, companyId } },
    });
    if (!membership) return res.status(403).json({ success: false, message: "Not part of this company" });

    await prisma.user.update({
      where: { id: userId },
      data: { activeCompanyId: companyId },
    });

    res.json({ success: true, message: "Company switched successfully" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
