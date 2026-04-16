/**
 * AI Expense Categorization Hook
 * Provides AI-powered expense categorization with confidence scoring
 */

import { useState } from 'react';
import { toast } from 'sonner';

interface CategorizationResult {
    success: boolean;
    category: string;
    confidence: number;
    tags: string[];
    reasoning: string;
}

export function useExpenseCategorization() {
    const [isLoading, setIsLoading] = useState(false);
    const [suggestion, setSuggestion] = useState<CategorizationResult | null>(null);

    const categorizeExpense = async (
        description: string,
        amount?: number,
        vendor?: string
    ) => {
        if (!description || description.length < 5) {
            setSuggestion(null);
            return;
        }

        setIsLoading(true);

        try {
            const response = await fetch('/api/v1/companies/expense/categorize', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    description,
                    amount: amount || 0,
                    vendor: vendor || '',
                }),
            });

            const data = await response.json();

            if (data.success) {
                setSuggestion(data);
            } else {
                toast.error('Failed to categorize expense');
                setSuggestion(null);
            }
        } catch (error) {
            console.error('Expense categorization error:', error);
            setSuggestion(null);
        } finally {
            setIsLoading(false);
        }
    };

    const clearSuggestion = () => {
        setSuggestion(null);
    };

    return {
        suggestion,
        isLoading,
        categorizeExpense,
        clearSuggestion,
    };
}
