
export const ACCOUNT_MAPPINGS = {
  invoice: {
    debit: "Accounts Receivable",        // customer owes money → Asset
    credit: "Sales Revenue",             // company earns → Income
    taxCredit: "GST Payable",            // GST liability
  },
  payment: {
    debit: "Bank Account",               // money received → Asset
    credit: "Accounts Receivable",       // reduces customer debt → Asset
  },
  expense: {
    debit: "Expense Account",            // expense → Expense
    credit: "Bank Account",              // payment → Asset
    taxCredit: "GST Input Credit",       // recoverable GST
  },
};
