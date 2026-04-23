/**
 * When a passenger posts a "looking for driver" ride, the car's MPG is unknown
 * until a driver volunteers. We use this constant to estimate per-person cost
 * up-front — roughly the US fleet average for passenger cars.
 */
export const ESTIMATED_MPG = 25;

export type RideCostInput = {
  distanceMi: number;
  mpg: number;
  pricePerGal: number;
  passengerCount: number;
  extrasTotal?: number;
};

export type RideCostResult = {
  gallons: number;
  totalCost: number;
  perPassenger: number;
};

export function calculateRideCost(input: RideCostInput): RideCostResult {
  const { distanceMi, mpg, pricePerGal, passengerCount, extrasTotal = 0 } = input;

  if (!Number.isFinite(distanceMi) || distanceMi <= 0) {
    throw new Error('distanceMi must be a positive number');
  }
  if (!Number.isFinite(mpg) || mpg <= 0) {
    throw new Error('mpg must be a positive number');
  }
  if (!Number.isFinite(pricePerGal) || pricePerGal < 0) {
    throw new Error('pricePerGal must be non-negative');
  }
  if (!Number.isFinite(extrasTotal) || extrasTotal < 0) {
    throw new Error('extrasTotal must be non-negative');
  }
  if (!Number.isInteger(passengerCount) || passengerCount < 1) {
    throw new Error('passengerCount must be an integer >= 1');
  }

  const gallons = distanceMi / mpg;
  const totalCostRaw = gallons * pricePerGal + extrasTotal;
  const totalCost = Math.ceil(totalCostRaw);
  const perPassenger = Math.ceil(totalCostRaw / passengerCount);

  return { gallons, totalCost, perPassenger };
}
