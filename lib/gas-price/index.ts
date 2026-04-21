export type GasPriceQuery = {
  lat?: number;
  lng?: number;
  state?: string;
};

export interface GasPriceProvider {
  readonly id: string;
  getPricePerGallon(query?: GasPriceQuery): Promise<number>;
}

export { ManualPriceProvider } from './manual';
