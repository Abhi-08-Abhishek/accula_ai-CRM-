/**
 * AI Reconciliation Engine
 * Uses OpenRouter for intelligent transaction matching
 * Extends BaseAIService for unified audit logging and multi-tenant security
 */

import { BaseAIService } from '../ai/BaseAIService.js';
import { PromptRegistry } from '../ai/PromptRegistry.js';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('aiReconciliationEngine');

class AIReconciliationEngine extends BaseAIService {
    constructor() {
        super('AIReconciliationEngine');
        this.enabled = process.env.AI_ENABLED === 'true' && !!this.openRouterApiKey;
    }

    /**
     * Use AI for complex matching when rule-based fails
     */
    async aiAssistedMatch(bankTransaction, candidates, companyId) {
        if (!this.enabled) return null;

        try {
            const companyContext = await this.getCompanyContext(companyId);
            const candidatesList = candidates.slice(0, 10).map((c, i) =>
                `${i + 1}. Type: ${c.type}, Amount: ₹${c.amount?.toFixed(2)}, Date: ${c.date ? new Date(c.date).toISOString().split('T')[0] : 'N/A'}, Name: ${c.customer?.name || c.vendor?.name || c.vendorName || 'N/A'}`
            ).join('\n');

            const prompt = PromptRegistry.ANALYSIS.BANK_RECONCILIATION({
                date: new Date(bankTransaction.date).toISOString().split('T')[0],
                amount: bankTransaction.amount.toFixed(2),
                description: bankTransaction.description || 'N/A',
                type: bankTransaction.type,
                candidates: candidatesList,
                context: companyContext
            });

            const result = await this.executeQuery(prompt, {
                companyId,
                intent: 'bank_reconciliation',
                json: true,
                useFastModel: true,
                temperature: 0.1
            });

            if (result.success && result.text) {
                const jsonMatch = result.text.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    const parsed = JSON.parse(jsonMatch[0]);
                    return parsed.matches || [];
                }
            }
        } catch (error) {
            logger.error(`AI matching failed [${companyId}]:`, error.message);
        }

        return null;
    }

    // Keep business logic methods (calculateMatchScore, findBestMatches, etc.) mostly as is but cleaned up
    calculateMatchScore(bankTxn, entity, patterns = []) {
        let score = 0;
        const weights = { amountMatch: 40, dateProximity: 20, descriptionMatch: 25, patternMatch: 15 };

        // 1. Amount match (40%)
        const amountDiff = Math.abs(bankTxn.amount - Math.abs(entity.amount));
        const amountTolerance = Math.abs(entity.amount) * 0.01;
        if (amountDiff === 0) score += weights.amountMatch;
        else if (amountDiff <= amountTolerance) score += weights.amountMatch * 0.9;
        else if (amountDiff <= Math.abs(entity.amount) * 0.05) score += weights.amountMatch * 0.5;

        // 2. Date proximity (20%)
        const bankDate = new Date(bankTxn.date);
        const entityDate = new Date(entity.date || entity.paymentDate || entity.issueDate);
        const daysDiff = Math.abs((bankDate - entityDate) / (1000 * 60 * 60 * 24));
        if (daysDiff === 0) score += weights.dateProximity;
        else if (daysDiff <= 1) score += weights.dateProximity * 0.9;
        else if (daysDiff <= 3) score += weights.dateProximity * 0.7;
        else if (daysDiff <= 7) score += weights.dateProximity * 0.3;

        // 3. Description (25%)
        const searchTerms = this.extractSearchTerms(entity);
        const descriptionLower = (bankTxn.description || '').toLowerCase();
        let matchedTerms = 0;
        for (const term of searchTerms) { if (descriptionLower.includes(term.toLowerCase())) matchedTerms++; }
        if (searchTerms.length > 0) score += (matchedTerms / searchTerms.length) * weights.descriptionMatch;

        // 4. Patterns (15%)
        const matchedPattern = patterns.find(p => this.matchesPattern(bankTxn.description, p.pattern));
        if (matchedPattern) score += weights.patternMatch;

        return Math.round(score);
    }

    extractSearchTerms(entity) {
        const terms = [];
        if (entity.invoiceNumber) terms.push(entity.invoiceNumber);
        if (entity.referenceNumber) terms.push(entity.referenceNumber);
        if (entity.customer?.name) terms.push(...entity.customer.name.split(' '));
        if (entity.vendor?.name) terms.push(...entity.vendor.name.split(' '));
        return terms.filter(t => t && t.length > 2);
    }

    matchesPattern(description, pattern) {
        if (!description || !pattern) return false;
        try {
            const regex = new RegExp(pattern, 'i');
            return regex.test(description);
        } catch {
            return description.toLowerCase().includes(pattern.toLowerCase());
        }
    }

    async findBestMatches(bankTransaction, companyId, options = {}) {
        const { maxMatches = 5, minConfidence = 50 } = options;
        const patterns = await this.getLearnedPatterns(companyId);
        const isDeposit = bankTransaction.type === 'Deposit';
        let candidates = [];

        if (isDeposit) {
            const [payments, invoices] = await Promise.all([
                prisma.payment.findMany({
                    where: { companyId, status: 'Success', amount: { gte: bankTransaction.amount * 0.95, lte: bankTransaction.amount * 1.05 } },
                    include: { customer: true, invoice: true }, take: 20
                }),
                prisma.invoice.findMany({
                    where: { companyId, status: { in: ['Unpaid', 'PartiallyPaid'] }, totalAmount: { gte: bankTransaction.amount * 0.95, lte: bankTransaction.amount * 1.05 } },
                    include: { customer: true }, take: 20
                })
            ]);
            candidates = [
                ...payments.map(p => ({ type: 'payment', id: p.id, amount: p.amount, date: p.completedAt || p.initiatedAt, reference: p.id, customer: p.customer, entity: p })),
                ...invoices.map(i => ({ type: 'invoice', id: i.id, amount: i.totalAmount, date: i.issueDate, reference: i.invoiceNumber, customer: i.customer, entity: i }))
            ];
        } else {
            const [vendorPayments, expenses] = await Promise.all([
                prisma.vendorPayment.findMany({
                    where: { companyId, status: 'Success', amount: { gte: bankTransaction.amount * 0.95, lte: bankTransaction.amount * 1.05 } },
                    include: { vendor: true }, take: 20
                }),
                prisma.expense.findMany({
                    where: { companyId, status: 'Approved', totalAmount: { gte: bankTransaction.amount * 0.95, lte: bankTransaction.amount * 1.05 } },
                    include: { category: true }, take: 20
                })
            ]);
            candidates = [
                ...vendorPayments.map(vp => ({ type: 'vendor_payment', id: vp.id, amount: vp.amount, date: vp.completedAt, reference: vp.id, vendor: vp.vendor, entity: vp })),
                ...expenses.map(e => ({ type: 'expense', id: e.id, amount: e.totalAmount, date: e.date, reference: e.id, description: e.description, entity: e }))
            ];
        }

        const scoredMatches = candidates.map(candidate => ({
            ...candidate,
            confidence: this.calculateMatchScore(bankTransaction, candidate.entity, patterns)
        }));

        const matches = scoredMatches
            .filter(m => m.confidence >= minConfidence)
            .sort((a, b) => b.confidence - a.confidence)
            .slice(0, maxMatches);

        return { transactionId: bankTransaction.id, matches, hasHighConfidenceMatch: matches.some(m => m.confidence >= 90), suggestedMatch: matches[0] || null };
    }

    async getLearnedPatterns(companyId) {
        try {
            return await prisma.reconciliationPattern?.findMany({ where: { companyId }, take: 50 }) || [];
        } catch { return []; }
    }

    async learnFromReconciliation(companyId, bankTransaction, matchedEntity, userId) {
        try {
            const pattern = this.extractPattern(bankTransaction.description);
            if (!pattern) return;
            await prisma.reconciliationPattern?.upsert({
                where: { companyId_pattern: { companyId, pattern } },
                create: { companyId, pattern, matchedType: matchedEntity.type, usageCount: 1, createdBy: userId },
                update: { usageCount: { increment: 1 }, lastUsedAt: new Date() }
            });
        } catch (e) { logger.debug('Pattern learning skipped'); }
    }

    extractPattern(description) {
        if (!description || description.length < 5) return null;
        let p = description.replace(/\d{4,}/g, '###').replace(/[A-Z0-9]{8,}/g, '###').trim();
        return p.length < 5 ? null : p;
    }

    async getCompanyContext(companyId) {
        try {
            const [company, topCustomers, topVendors] = await Promise.all([
                prisma.company.findUnique({ where: { id: companyId }, select: { industry: true } }),
                prisma.payment.groupBy({ by: ['customerName'], where: { companyId }, _count: true, take: 5 }),
                prisma.vendorPayment.groupBy({ by: ['vendorName'], where: { companyId }, _count: true, take: 5 })
            ]);
            return {
                businessType: company?.industry || 'General',
                topCustomers: topCustomers.map(c => c.customerName).filter(Boolean),
                topVendors: topVendors.map(v => v.vendorName).filter(Boolean)
            };
        } catch { return { businessType: 'General', topCustomers: [], topVendors: [] }; }
    }

    async bulkAutoReconcile(companyId, accountId, options = {}) {
        const { confidenceThreshold = 95, maxTransactions = 50, useAI = false } = options;
        const unreconciled = await prisma.bankTransaction.findMany({
            where: { companyId, bankAccountId: accountId, isReconciled: false },
            take: maxTransactions, orderBy: { date: 'desc' }
        });

        const results = { autoReconciled: [], needsReview: [] };
        for (const txn of unreconciled) {
            let matchResult = await this.findBestMatches(txn, companyId);
            if (useAI && !matchResult.hasHighConfidenceMatch && matchResult.matches.length > 0) {
                const aiMatches = await this.aiAssistedMatch(txn, matchResult.matches, companyId);
                // ... sync AI confidence logic
            }
            // ... bulk reconcile logic
        }
        return results;
    }
}

export const aiReconciliationEngine = new AIReconciliationEngine();
export default aiReconciliationEngine;
