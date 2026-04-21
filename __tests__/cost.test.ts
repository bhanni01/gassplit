import { calculateRideCost } from '../lib/cost';

describe('calculateRideCost', () => {
  it('computes gallons, total and per-passenger share (whole dollars, rounded up)', () => {
    const r = calculateRideCost({
      distanceMi: 340,
      mpg: 34,
      pricePerGal: 4.5,
      passengerCount: 2,
    });
    expect(r.gallons).toBeCloseTo(10, 6);
    // raw total = 45.00 → ceil → 45
    expect(r.totalCost).toBe(45);
    // raw per = 22.50 → ceil → 23
    expect(r.perPassenger).toBe(23);
  });

  it('rounds per-passenger up to the next dollar', () => {
    const r = calculateRideCost({
      distanceMi: 100,
      mpg: 30,
      pricePerGal: 4.0,
      passengerCount: 3,
    });
    // raw total = 13.333... → ceil → 14
    expect(r.totalCost).toBe(14);
    // raw per = 4.444... → ceil → 5
    expect(r.perPassenger).toBe(5);
  });

  it('handles single passenger', () => {
    const r = calculateRideCost({
      distanceMi: 50,
      mpg: 25,
      pricePerGal: 5.0,
      passengerCount: 1,
    });
    // raw = 10.00 → ceil → 10
    expect(r.totalCost).toBe(10);
    expect(r.perPassenger).toBe(10);
  });

  it('already-whole amounts are not inflated', () => {
    const r = calculateRideCost({
      distanceMi: 30,
      mpg: 30,
      pricePerGal: 4.0,
      passengerCount: 1,
    });
    // raw = 4.00 → ceil → 4 (not 5)
    expect(r.totalCost).toBe(4);
    expect(r.perPassenger).toBe(4);
  });

  it('rejects zero / negative distance', () => {
    expect(() =>
      calculateRideCost({ distanceMi: 0, mpg: 30, pricePerGal: 4, passengerCount: 1 }),
    ).toThrow(/distanceMi/);
  });

  it('rejects zero / negative MPG', () => {
    expect(() =>
      calculateRideCost({ distanceMi: 100, mpg: 0, pricePerGal: 4, passengerCount: 1 }),
    ).toThrow(/mpg/);
  });

  it('rejects passenger count < 1', () => {
    expect(() =>
      calculateRideCost({ distanceMi: 100, mpg: 30, pricePerGal: 4, passengerCount: 0 }),
    ).toThrow(/passengerCount/);
  });

  it('allows free gas (price 0)', () => {
    const r = calculateRideCost({
      distanceMi: 100,
      mpg: 30,
      pricePerGal: 0,
      passengerCount: 2,
    });
    expect(r.totalCost).toBe(0);
    expect(r.perPassenger).toBe(0);
  });

  it('adds extrasTotal to the total before splitting', () => {
    // gas = 100/25*4 = 16; total raw = 16 + 15 = 31; per = ceil(31/2) = 16
    const r = calculateRideCost({
      distanceMi: 100,
      mpg: 25,
      pricePerGal: 4,
      passengerCount: 2,
      extrasTotal: 15,
    });
    expect(r.totalCost).toBe(31);
    expect(r.perPassenger).toBe(16);
  });

  it('omitting extrasTotal matches prior behavior', () => {
    const baseline = calculateRideCost({
      distanceMi: 340, mpg: 34, pricePerGal: 4.5, passengerCount: 2,
    });
    const withZero = calculateRideCost({
      distanceMi: 340, mpg: 34, pricePerGal: 4.5, passengerCount: 2, extrasTotal: 0,
    });
    expect(withZero).toEqual(baseline);
  });

  it('rejects negative extrasTotal', () => {
    expect(() =>
      calculateRideCost({
        distanceMi: 100, mpg: 30, pricePerGal: 4, passengerCount: 1, extrasTotal: -5,
      }),
    ).toThrow(/extrasTotal/);
  });
});
