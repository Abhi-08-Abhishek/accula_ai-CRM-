// src/utils/categorizeTransaction.js
export const categorizeTransaction = (t) => {
    const d = (t.description || "").toLowerCase();
  
    if (/salary|payroll|credit salary|salary a\/c|ct-credit|salary/i.test(d)) return "Income";
    if (/upi|gpay|phonepe|paytm|bhim|google pay|tez/i.test(d)) return "UPI";
    if (/atm|withdrawal|cash withdraw|cash wdl/i.test(d)) return "Cash Withdrawal";
    if (/rent|lodg|apartment|house rent|rental/i.test(d)) return "Rent";
    if (/fuel|petrol|diesel|indianoil|hpcl|bharat|shell/i.test(d)) return "Fuel";
    if (/amazon|flipkart|myntra|ajio|snapdeal|shop|shopping|store/i.test(d)) return "Shopping";
    if (/grocery|bigbasket|dmart|reliance fresh|grocery/i.test(d)) return "Groceries";
    if (/emi|loan|interest|hdfc emi|icici emi|equated monthly/i.test(d)) return "Loan/EMI";
    if (/subscription|netflix|spotify|hotstar|prime|subscription/i.test(d)) return "Subscriptions";
    if (/bank charges|service charge|fee|late fee/i.test(d)) return "Bank Charges";
    if (/tax|tds|gst/i.test(d)) return "Taxes";
    if (/transfer|neft|imps|rtgs|from account/i.test(d)) return "Transfer";
    // merchant UPI patterns and card patterns
    if (/pos|swipe|card|visa|mastercard|maestro|rupay/i.test(d)) return "Card Payment";
    return "Uncategorized";
  };
  
