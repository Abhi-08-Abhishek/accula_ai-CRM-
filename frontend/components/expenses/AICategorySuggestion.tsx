/**
 * AI Categorization Suggestion Component
 * Shows AI-powered category suggestions with confidence score
 */

import React from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Check } from 'lucide-react';

interface AICategorySuggestionProps {
    category: string;
    confidence: number;
    tags: string[];
    reasoning?: string;
    onAccept: () => void;
    onDismiss: () => void;
}

export function AICategorySuggestion({
    category,
    confidence,
    tags,
    reasoning,
    onAccept,
    onDismiss,
}: AICategorySuggestionProps) {
    const confidencePercent = Math.round(confidence * 100);
    const confidenceColor =
        confidence >= 0.9
            ? 'text-green-600'
            : confidence >= 0.7
                ? 'text-blue-600'
                : 'text-yellow-600';

    return (
        <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg space-y-3">
            <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-blue-600" />
                    <span className="font-semibold text-blue-900">AI Suggestion</span>
                </div>
                <Badge variant="secondary" className={confidenceColor}>
                    {confidencePercent}% confident
                </Badge>
            </div>

            <div className="space-y-2">
                <div>
                    <span className="text-sm text-gray-600">Category:</span>
                    <p className="font-semibold text-lg text-gray-900">{category}</p>
                </div>

                {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                        {tags.map((tag, index) => (
                            <Badge key={index} variant="outline" className="text-xs">
                                #{tag}
                            </Badge>
                        ))}
                    </div>
                )}

                {reasoning && (
                    <p className="text-sm text-gray-600 italic">{reasoning}</p>
                )}
            </div>

            <div className="flex gap-2">
                <Button
                    size="sm"
                    onClick={onAccept}
                    className="flex items-center gap-1"
                >
                    <Check className="h-4 w-4" />
                    Use Suggestion
                </Button>
                <Button size="sm" variant="outline" onClick={onDismiss}>
                    Dismiss
                </Button>
            </div>
        </div>
    );
}
