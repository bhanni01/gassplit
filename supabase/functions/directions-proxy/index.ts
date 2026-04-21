// Deno Edge Function — proxies Google Directions / Places Autocomplete so the
// API key is never shipped in the mobile bundle. Requires GOOGLE_MAPS_API_KEY
// secret set via `supabase secrets set GOOGLE_MAPS_API_KEY=...`.
//
// Routes (by ?op=):
//   op=autocomplete&input=...  → Places Autocomplete
//   op=place&place_id=...      → Place Details (lat/lng)
//   op=directions&origin=...&destination=...  → Directions (distance + duration)

const KEY = Deno.env.get('GOOGLE_MAPS_API_KEY') ?? '';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function forward(url: string) {
  const res = await fetch(url);
  const body = await res.json();
  return json(body, res.status);
}

Deno.serve(async (req) => {
  if (!KEY) return json({ error: 'missing GOOGLE_MAPS_API_KEY' }, 500);

  const url = new URL(req.url);
  const op = url.searchParams.get('op');

  if (op === 'autocomplete') {
    const input = url.searchParams.get('input');
    if (!input) return json({ error: 'input required' }, 400);
    return forward(
      `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(input)}&key=${KEY}`,
    );
  }

  if (op === 'place') {
    const placeId = url.searchParams.get('place_id');
    if (!placeId) return json({ error: 'place_id required' }, 400);
    return forward(
      `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(placeId)}&fields=geometry,formatted_address&key=${KEY}`,
    );
  }

  if (op === 'directions') {
    const origin = url.searchParams.get('origin');
    const destination = url.searchParams.get('destination');
    if (!origin || !destination) return json({ error: 'origin and destination required' }, 400);
    return forward(
      `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&units=imperial&key=${KEY}`,
    );
  }

  return json({ error: 'unknown op' }, 400);
});
