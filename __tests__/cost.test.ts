import { calculateRideCost } from '../lib/cost';

describe('calculateRideCost', () => {
  it('computes gallons, total and per-passenger share', () => {
    const r = calculateRideCost({
      distanceMi: 340,
      mpg: 34,
      pricePerGal: 4.5,
      passengerCount: 2,
    });
    expect(r.gallons).toBeCloseTo(10, 6);
    expect(r.totalCost).toBe(45);
    expect(r.perPassenger).toBe(22.5);
  });

  it('rounds per-passenger to cents', () => {
    const r = calculateRideCost({
      distanceMi: 100,
      mpg: 30,
      pricePerGal: 4.0,
      passengerCount: 3,
    });
    expect(r.totalCost).toBeCloseTo(13.33, 2);
    expect(r.perPassenger).toBeCloseTo(4.44, 2);
  });

  it('handles single passenger', () => {
    const r = calculateRideCost({
      distanceMi: 50,
      mpg: 25,
      pricePerGal: 5.0,
      passengerCount: 1,
    });
    expect(r.totalCost).toBe(10);
    expect(r.perPassenger).toBe(10);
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
});
