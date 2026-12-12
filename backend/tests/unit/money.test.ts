import { calculateTotalPrice } from '../../src/utils/money';

describe('Money calculation utility', () => {
  it('avoids IEEE-754 floating-point precision drift', () => {
    expect(calculateTotalPrice(19.99, 3)).toBe(59.97);
    expect(calculateTotalPrice(499.5, 4)).toBe(1998);
    expect(calculateTotalPrice(0, 5)).toBe(0);
  });
});
