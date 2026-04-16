
export const calculateGST = (items, isInterState = false) => {
  const round = (num) => Math.round((num + Number.EPSILON) * 100) / 100;

  // Subtotal is the sum of (quantity * rate) BEFORE any discounts
  const subTotal = items.reduce((acc, item) => acc + Number(item.quantity) * Number(item.rate), 0);

  // Total item-level discounts
  const totalItemDiscount = items.reduce((acc, item) => acc + Number(item.discount || 0), 0);

  // Calculate taxable amount (quantity * rate - discount) for each item, then apply GST
  const rawGstAmount = items.reduce(
    (acc, item) => {
      const taxableAmount = (Number(item.quantity) * Number(item.rate)) - Number(item.discount || 0);
      return acc + ((item.gstRate ?? 18) / 100) * taxableAmount;
    },
    0
  );

  const gstAmount = round(rawGstAmount);
  const cgst = round(isInterState ? 0 : gstAmount / 2);
  const sgst = round(isInterState ? 0 : gstAmount / 2);
  const igst = round(isInterState ? gstAmount : 0);

  // Total amount is (Subtotal - Item Discounts) + GST
  const totalAmount = round(subTotal - totalItemDiscount + gstAmount);

  return {
    subTotal: round(subTotal),
    totalItemDiscount: round(totalItemDiscount),
    taxableAmount: round(subTotal - totalItemDiscount),
    cgst,
    sgst,
    igst,
    totalGST: gstAmount,
    totalAmount
  };
};
