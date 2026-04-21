import { ManualPriceProvider } from '../lib/gas-price';

describe('ManualPriceProvider', () => {
  it('returns the configured price', async () => {
    const p = new ManualPriceProvider(4.25);
    await expect(p.getPricePerGallon()).resolves.toBe(4.25);
    expect(p.id).toBe('manual');
  });

  it('rejects negative price', () => {
    expect(() => new ManualPriceProvider(-1)).toThrow();
  });

  it('allows zero price', async () => {
    const p = new ManualPriceProvider(0);
    await expect(p.getPricePerGallon()).resolves.toBe(0);
  });
});
