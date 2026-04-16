'use client';

import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PaginationProps {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    itemsPerPage: number;
    onPageChange: (page: number) => void;
    onItemsPerPageChange?: (itemsPerPage: number) => void;
    isDark?: boolean;
}

const pageSizeOptions = [10, 20, 30, 50, 100];

export default function Pagination({
    currentPage,
    totalPages,
    totalItems,
    itemsPerPage,
    onPageChange,
    onItemsPerPageChange,
    isDark
}: PaginationProps) {
    const startItem = (currentPage - 1) * itemsPerPage + 1;
    const endItem = Math.min(currentPage * itemsPerPage, totalItems);

    const getVisiblePages = () => {
        const pages: (number | string)[] = [];
        const delta = 2;

        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
        } else {
            pages.push(1);
            if (currentPage > delta + 2) pages.push('...');
            for (let i = Math.max(2, currentPage - delta); i <= Math.min(totalPages - 1, currentPage + delta); i++) {
                pages.push(i);
            }
            if (currentPage < totalPages - delta - 1) pages.push('...');
            if (totalPages > 1) pages.push(totalPages);
        }
        return pages;
    };

    return (
        <div className={cn(
            "flex items-center justify-between px-4 py-3 border-t",
            isDark ? "border-[#2d3136]" : "border-gray-200"
        )}>
            {/* Left: Items count and page size */}
            <div className="flex items-center gap-4">
                <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                    Showing {startItem} - {endItem} of {totalItems}
                </span>
                {onItemsPerPageChange && (
                    <div className="flex items-center gap-2">
                        <span className={cn("text-sm", isDark ? "text-gray-500" : "text-gray-400")}>per page:</span>
                        <Select value={String(itemsPerPage)} onValueChange={(val) => onItemsPerPageChange(Number(val))}>
                            <SelectTrigger className={cn("w-[70px] h-8", isDark ? "bg-[#2d3136] border-[#3d4148]" : "")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent className={isDark ? "bg-[#232629] border-[#2d3136]" : ""}>
                                {pageSizeOptions.map((size) => (
                                    <SelectItem key={size} value={String(size)}>{size}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
            </div>

            {/* Right: Page navigation */}
            <div className="flex items-center gap-1">
                <Button
                    variant="ghost"
                    size="sm"
                    className={cn("h-8 w-8 p-0", isDark ? "hover:bg-[#2d3136]" : "")}
                    onClick={() => onPageChange(1)}
                    disabled={currentPage === 1}
                >
                    <ChevronsLeft className="h-4 w-4" />
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    className={cn("h-8 w-8 p-0", isDark ? "hover:bg-[#2d3136]" : "")}
                    onClick={() => onPageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                >
                    <ChevronLeft className="h-4 w-4" />
                </Button>

                {getVisiblePages().map((page, index) => (
                    typeof page === 'number' ? (
                        <Button
                            key={index}
                            variant={currentPage === page ? "default" : "ghost"}
                            size="sm"
                            className={cn(
                                "h-8 w-8 p-0",
                                currentPage === page ? "bg-blue-600 hover:bg-blue-700" : isDark ? "hover:bg-[#2d3136]" : ""
                            )}
                            onClick={() => onPageChange(page)}
                        >
                            {page}
                        </Button>
                    ) : (
                        <span key={index} className={cn("px-1", isDark ? "text-gray-500" : "text-gray-400")}>...</span>
                    )
                ))}

                <Button
                    variant="ghost"
                    size="sm"
                    className={cn("h-8 w-8 p-0", isDark ? "hover:bg-[#2d3136]" : "")}
                    onClick={() => onPageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                >
                    <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    className={cn("h-8 w-8 p-0", isDark ? "hover:bg-[#2d3136]" : "")}
                    onClick={() => onPageChange(totalPages)}
                    disabled={currentPage === totalPages}
                >
                    <ChevronsRight className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}
