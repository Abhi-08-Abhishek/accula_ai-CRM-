

import crypto from "crypto";

export const generateInvoiceHash = (payload) => {
  const rawData = JSON.stringify({
    number: payload.invoiceNumber,
    amount: payload.totalAmount,
    customer: payload.customer || payload.customerId,
    date: payload.issueDate,
  });
  return crypto.createHash("sha256").update(rawData).digest("hex");
};
