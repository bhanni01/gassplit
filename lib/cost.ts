export type RideCostInput = {
  distanceMi: number;
  mpg: number;
  pricePerGal: number;
  passengerCount: number;
};

export type RideCostResult = {
  gallons: number;
  totalCost: number;
  perPassenger: number;
};

export function calculateRideCost(input: RideCostInput): RideCostResult {
  const { distanceMi, mpg, pricePerGal, passengerCount } = input;

  if (!Number.isFinite(distanceMi) || distanceMi <= 0) {
    throw new Error('distanceMi must be a positive number');
  }
  if (!Number.isFinite(mpg) || mpg <= 0) {
    throw new Error('mpg must be a positive number');
  }
  if (!Number.isFinite(pricePerGal) || pricePerGal < 0) {
    throw new Error('pricePerGal must be non-negative');
  }
  if (!Number.isInteger(passengerCount) || passengerCount < 1) {
    throw new Error('passengerCount must be an integer >= 1');
  }

  const gallons = distanceMi / mpg;
  const totalCostRaw = gallons * pricePerGal;
  const totalCost = round2(totalCostRaw);
  const perPassenger = round2(totalCostRaw / passengerCount);

  return { gallons, totalCost, perPassenger };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
