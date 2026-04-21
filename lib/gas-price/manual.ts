import type { GasPriceProvider } from './index';

export class ManualPriceProvider implements GasPriceProvider {
  readonly id = 'manual';
  constructor(private readonly pricePerGal: number) {
    if (!Number.isFinite(pricePerGal) || pricePerGal < 0) {
      throw new Error('pricePerGal must be non-negative');
    }
  }
  async getPricePerGallon(): Promise<number> {
    return this.pricePerGal;
  }
}
