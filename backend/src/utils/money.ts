/**
 * Rounds monetary calculations to two decimal places to prevent IEEE-754 float drift.
 */
export function calculateTotalPrice(unitPrice: number, quantity: number): number {
  return Math.round(unitPrice * quantity * 100) / 100;
}
