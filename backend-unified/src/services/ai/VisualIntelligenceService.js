import axios from 'axios';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('visual-intelligence-service');

export class VisualIntelligenceService {
    /**
     * Generate a chart URL for a given data set
     * @param {string} type - 'bar', 'line', 'pie'
     * @param {string} label - Title of the chart
     * @param {Array} labels - X-axis labels
     * @param {Array} data - Y-axis data points
     * @returns {string} URL to the generated image
     */
    static generateChartUrl(type, title, labels, data, color = 'rgb(79, 70, 229)') {
        const chartConfig = {
            type,
            data: {
                labels,
                datasets: [{
                    label: title,
                    data,
                    backgroundColor: type === 'pie' ? [
                        'rgba(255, 99, 132, 0.5)',
                        'rgba(54, 162, 235, 0.5)',
                        'rgba(255, 206, 86, 0.5)',
                        'rgba(75, 192, 192, 0.5)',
                        'rgba(153, 102, 255, 0.5)'
                    ] : color,
                    borderColor: color,
                    borderWidth: 1
                }]
            },
            options: {
                title: {
                    display: true,
                    text: title
                },
                scales: type !== 'pie' ? {
                    yAxes: [{
                        ticks: {
                            beginAtZero: true
                        }
                    }]
                } : {}
            }
        };

        const encodedConfig = encodeURIComponent(JSON.stringify(chartConfig));
        return `https://quickchart.io/chart?c=${encodedConfig}&width=600&height=400&format=png&backgroundColor=white`;
    }

    /**
     * Specialized: Weekly Income vs Expense Chart
     */
    static getWeeklyPerformanceChart(incomeData, expenseData) {
        const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const chartConfig = {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Income',
                        data: incomeData,
                        borderColor: 'rgb(34, 197, 94)',
                        fill: false
                    },
                    {
                        label: 'Expense',
                        data: expenseData,
                        borderColor: 'rgb(239, 68, 68)',
                        fill: false
                    }
                ]
            },
            options: {
                title: { display: true, text: 'Weekly Financial Performance' }
            }
        };
        const encodedConfig = encodeURIComponent(JSON.stringify(chartConfig));
        return `https://quickchart.io/chart?c=${encodedConfig}&width=600&height=400&format=png&backgroundColor=white`;
    }
}

export default VisualIntelligenceService;
