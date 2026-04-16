/**
 * Shared date formatting utilities
 * Use these instead of defining formatDate locally in each component
 */

// Standard format: "25 Dec 2024"
export const formatDate = (date: string | Date): string => {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
};

// Full format with weekday: "Wed, 25 Dec 2024"
export const formatDateFull = (date: string | Date): string => {
    if (!date) return '-';
    return new Date(date).toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
};

// Relative time: "2 days ago", "in 3 days"
export const formatRelativeDate = (date: string | Date): string => {
    if (!date) return '-';
    const now = new Date();
    const target = new Date(date);
    const diffMs = target.getTime() - now.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Tomorrow';
    if (diffDays === -1) return 'Yesterday';
    if (diffDays > 0) return `in ${diffDays} days`;
    return `${Math.abs(diffDays)} days ago`;
};

// Check if date is overdue
export const isOverdue = (dueDate: string | Date): boolean => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
};

// Get days until due (negative = overdue)
export const daysUntilDue = (dueDate: string | Date): number => {
    if (!dueDate) return 0;
    const now = new Date();
    const due = new Date(dueDate);
    return Math.round((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
};
