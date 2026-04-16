
/**
 * Industrial Logistics Document Template
 * For Gate Pass, Loading Advice, and Dispatch Order
 */

import { numberToWords } from '../../utils/invoice/currencyUtils.js';

export const logisticsTemplate = (data, type = 'Gate Pass') => {
    const fmt = (v) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v) || 0);
    
    const fmtDate = (d) => {
        if (!d) return '-';
        return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    };

    const fmtTime = (d) => {
        if (!d) return '-';
        return new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    };

    const company = data.company || {};
    const party = data.customer || data.vendor || {};
    const items = data.items || [];
    
    // Header Logic
    let docNumber = '';
    let docDate = data.createdAt || new Date();
    
    if (type === 'Gate Pass') docNumber = data.gatePassNumber || 'GP-TEMP';
    else if (type === 'Loading Advice' || type === 'Unloading Advice') docNumber = data.adviceNumber || 'LA-TEMP';
    else if (type === 'Dispatch Order') docNumber = data.dispatchOrderNumber || 'DO-TEMP';
    else if (type === 'Quality Verification') docNumber = data.id?.substring(0, 8).toUpperCase() || 'QC-TEMP';

    const renderItems = () => {
        if (items.length === 0) return '<tr><td colspan="6" style="text-align:center; padding: 20px;">No items listed</td></tr>';
        
        return items.map((item, idx) => `
            <tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td>
                    <div style="font-weight: bold; font-size: 11px;">${item.item?.title || item.product?.name || item.description || 'ITEM'}</div>
                    <div style="font-size: 9px; color: #666;">${item.batchNumber ? 'Batch: ' + item.batchNumber : ''}</div>
                </td>
                <td style="text-align:center; font-weight: bold;">${item.variety || '-'}</td>
                <td style="text-align:center; color: #1a73e8; font-weight: 500;">${item.location || '-'}</td>
                <td style="text-align:right;">
                    <span style="font-size: 12px; font-weight: bold;">${item.quantity || 0}</span>
                </td>
                <td style="text-align:right; font-weight: bold; font-size: 12px;">${item.weight || item.actualWeight ? (item.weight || item.actualWeight) + ' kg' : '-'}</td>
            </tr>
        `).join('');
    };

    const renderQCReport = () => {
        if (type !== 'Quality Verification') return '';
        const params = data.parameterDetails || {};
        return `
        <div class="info-box" style="margin-top: 20px; border-color: #1a73e8;">
            <div class="info-title" style="color: #1a73e8; border-bottom-color: #1a73e8;">Laboratory Analysis Results</div>
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; padding: 5px;">
                ${Object.entries(params).map(([key, value]) => `
                    <div style="border-bottom: 1px solid #eee; padding-bottom: 5px;">
                        <div style="font-size: 9px; color: #666; text-transform: uppercase;">${key.replace(/([A-Z])/g, ' $1')}</div>
                        <div style="font-size: 13px; font-weight: bold;">${value}</div>
                    </div>
                `).join('')}
            </div>
            <div style="margin-top: 15px; padding: 10px; background: ${data.status === 'Passed' ? '#f1f8e9' : '#fff3e0'}; border-radius: 4px; text-align: center;">
                <span style="font-weight: bold; color: ${data.status === 'Passed' ? '#2e7d32' : '#e65100'}; font-size: 14px;">
                    STATUS: ${data.status?.toUpperCase() || 'Passed'}
                </span>
            </div>
        </div>
        `;
    };

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body { font-family: 'Inter', Arial, sans-serif; font-size: 11px; margin: 0; padding: 30px; color: #333; }
        .header { display: flex; justify-content: space-between; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
        .company-info { flex: 1; }
        .company-name { font-size: 18px; font-weight: bold; margin-bottom: 5px; text-transform: uppercase; }
        .company-addr { font-size: 10px; color: #555; max-width: 300px; }
        .doc-title { text-align: right; }
        .doc-type { font-size: 20px; font-weight: bold; color: #000; text-transform: uppercase; }
        .doc-no { font-size: 12px; margin-top: 5px; }
        
        .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
        .info-box { border: 1px solid #ccc; padding: 10px; border-radius: 4px; }
        .info-title { font-weight: bold; font-size: 10px; text-transform: uppercase; color: #666; border-bottom: 1px solid #eee; margin-bottom: 8px; padding-bottom: 3px; }
        .info-row { display: flex; margin-bottom: 4px; }
        .info-label { width: 100px; font-weight: 600; color: #444; }
        .info-value { flex: 1; font-weight: bold; }

        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
        th { background: #f5f5f5; border: 1px solid #000; padding: 8px; font-weight: bold; text-align: left; text-transform: uppercase; font-size: 10px; }
        td { border: 1px solid #ccc; padding: 8px; }
        
        .industrial-metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 20px; }
        .metric-card { background: #f9f9f9; border: 1px dashed #999; padding: 10px; text-align: center; }
        .metric-label { font-size: 9px; color: #777; margin-bottom: 5px; }
        .metric-value { font-size: 14px; font-weight: bold; }

        .footer { margin-top: 50px; display: flex; justify-content: space-between; }
        .signature-box { width: 150px; border-top: 1px solid #000; text-align: center; padding-top: 5px; font-weight: bold; }
        .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-45deg); font-size: 80px; color: rgba(0,0,0,0.03); z-index: -1; white-space: nowrap; }
    </style>
</head>
<body>
    <div class="watermark">SMF LOGISTICS</div>

    <div class="header">
        <div class="company-info">
            <div class="company-name">${company.name || 'SHRI MUMMA FOOD INDUSTRIES'}</div>
            <div class="company-addr">
                ${[company.addressLine1, company.addressLine2, company.city, company.state, company.zipcode].filter(Boolean).join(', ')}
                <br>GSTIN: ${company.gstin || '-'} | Phone: ${company.phone || '-'}
            </div>
        </div>
        <div class="doc-title">
            <div class="doc-type">${type}</div>
            <div class="doc-no">Number: <strong>${docNumber}</strong> ${data.isFallback ? '(FB)' : ''}</div>
            <div class="doc-no">Date: ${fmtDate(docDate)}</div>
        </div>
    </div>

    <div class="info-grid">
        <div class="info-box">
            <div class="info-title">Vehicle & Logistics Details</div>
            <div class="info-row"><span class="info-label">Truck No:</span><span class="info-value" style="font-size: 14px;">${data.truckNumber || data.vehicleNumber || '-'}</span></div>
            <div class="info-row"><span class="info-label">Transporter:</span><span class="info-value">${data.transporterName || '-'}</span></div>
            <div class="info-row"><span class="info-label">Broker:</span><span class="info-value">${data.brokerName || '-'}</span></div>
            <div class="info-row"><span class="info-label">City/Dest:</span><span class="info-value">${data.destinationCity || '-'}</span></div>
        </div>
        <div class="info-box">
            <div class="info-title">Engagement Details</div>
            <div class="info-row"><span class="info-label">Reference SO:</span><span class="info-value">${data.salesOrder?.orderNumber || data.referenceNumber || '-'}</span></div>
            <div class="info-row"><span class="info-label">Driver Name:</span><span class="info-value">${data.driverName || '-'}</span></div>
            <div class="info-row"><span class="info-label">Driver Phone:</span><span class="info-value">${data.driverMobile || data.driverPhone || '-'}</span></div>
            <div class="info-row"><span class="info-label">Status:</span><span class="info-value" style="color: #1a73e8;">${data.status || 'Verified'}</span></div>
        </div>
    </div>

    ${renderQCReport()}

    ${type === 'Gate Pass' ? `
    <div class="industrial-metrics">
        <div class="metric-card">
            <div class="metric-label">In Weight</div>
            <div class="metric-value">${fmt(data.weightIn || data.inWeight)} kg</div>
            <div style="font-size: 8px; color: #999;">IN: ${fmtTime(data.inTime || data.createdAt)}</div>
        </div>
        <div class="metric-card">
            <div class="metric-label">Out Weight</div>
            <div class="metric-value">${data.weightOut || data.outWeight ? fmt(data.weightOut || data.outWeight) + ' kg' : 'PENDING'}</div>
            <div style="font-size: 8px; color: #999;">OUT: ${fmtTime(data.outTime)}</div>
        </div>
        <div class="metric-card" style="background: #e3f2fd; border-style: solid; border-color: #1a73e8;">
            <div class="metric-label">Net Payload</div>
            <div class="metric-value" style="color: #1a73e8; font-size: 16px;">
                ${(data.weightOut || data.outWeight) && (data.weightIn || data.inWeight) ? fmt(Math.abs((data.weightOut || data.outWeight) - (data.weightIn || data.inWeight))) + ' kg' : '-'}
            </div>
        </div>
    </div>
    ` : ''}

    <table>
        <thead>
            <tr>
                <th style="width: 40px; text-align:center;">S.No</th>
                <th>Item / Description</th>
                <th style="width: 100px; text-align:center;">Variety/Gins</th>
                <th style="width: 100px; text-align:center;">Location</th>
                <th style="width: 80px; text-align:right;">Qty</th>
                <th style="width: 80px; text-align:right;">Weight</th>
            </tr>
        </thead>
        <tbody>
            ${renderItems()}
        </tbody>
    </table>

    <div style="margin-bottom: 20px;">
        <strong>Remarks/Instructions:</strong>
        <p style="font-size: 10px; line-height: 1.4; color: #666;">
            ${data.notes || 'Confirm variety and bag count before loading. Ensure vehicle is properly secured.'}
        </p>
    </div>

    <div class="footer">
        <div>
            <div style="font-size: 9px; margin-bottom: 40px;">Driver Signature</div>
            <div class="signature-box">Driver/Rep.</div>
        </div>
        <div style="text-align: center;">
            <div style="font-size: 9px; margin-bottom: 40px;">Loader Verification</div>
            <div class="signature-box">Loader</div>
        </div>
        <div>
            <div style="font-size: 9px; margin-bottom: 40px;">For SHRI MUMMA FOOD INDUSTRIES</div>
            <div class="signature-box">Authorized Signatory</div>
        </div>
    </div>
</body>
</html>
    `;
};
