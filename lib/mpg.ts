const BASE = 'https://www.fueleconomy.gov/ws/rest/vehicle';

type MenuItem = { text: string; value: string };
type MenuResponse = { menuItem: MenuItem | MenuItem[] } | null;

async function fetchMenu(path: string): Promise<string[]> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`fueleconomy.gov ${res.status}`);
  const json = (await res.json()) as MenuResponse;
  if (!json || !json.menuItem) return [];
  const items = Array.isArray(json.menuItem) ? json.menuItem : [json.menuItem];
  return items.map((i) => i.value);
}

export async function listYears(): Promise<string[]> {
  return fetchMenu('/menu/year');
}

export async function listMakes(year: string): Promise<string[]> {
  return fetchMenu(`/menu/make?year=${encodeURIComponent(year)}`);
}

export async function listModels(year: string, make: string): Promise<string[]> {
  return fetchMenu(
    `/menu/model?year=${encodeURIComponent(year)}&make=${encodeURIComponent(make)}`,
  );
}

export async function listVehicleOptions(
  year: string,
  make: string,
  model: string,
): Promise<{ id: string; label: string }[]> {
  const res = await fetch(
    `${BASE}/menu/options?year=${encodeURIComponent(year)}&make=${encodeURIComponent(make)}&model=${encodeURIComponent(model)}`,
    { headers: { Accept: 'application/json' } },
  );
  if (!res.ok) throw new Error(`fueleconomy.gov ${res.status}`);
  const json = (await res.json()) as MenuResponse;
  if (!json || !json.menuItem) return [];
  const items = Array.isArray(json.menuItem) ? json.menuItem : [json.menuItem];
  return items.map((i) => ({ id: i.value, label: i.text }));
}

export async function getCombinedMpg(vehicleId: string): Promise<number> {
  const res = await fetch(`${BASE}/${encodeURIComponent(vehicleId)}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`fueleconomy.gov ${res.status}`);
  const json = (await res.json()) as { comb08?: string | number };
  const mpg = Number(json.comb08);
  if (!Number.isFinite(mpg) || mpg <= 0) {
    throw new Error('No combined MPG available for this vehicle');
  }
  return mpg;
}
