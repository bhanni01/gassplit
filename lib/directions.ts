// Client-side wrapper around the directions-proxy Edge Function.
// Only call these once the Supabase project + GOOGLE_MAPS_API_KEY secret are live.

import { supabase } from './supabase';

const FN = 'directions-proxy';

export type Suggestion = { place_id: string; description: string };

export async function autocomplete(input: string): Promise<Suggestion[]> {
  if (!input.trim()) return [];
  const { data, error } = await supabase.functions.invoke(`${FN}?op=autocomplete&input=${encodeURIComponent(input)}`);
  if (error) throw error;
  return (data?.predictions ?? []).map((p: { place_id: string; description: string }) => ({
    place_id: p.place_id,
    description: p.description,
  }));
}

export async function placeDetails(placeId: string): Promise<{ lat: number; lng: number; formatted: string }> {
  const { data, error } = await supabase.functions.invoke(`${FN}?op=place&place_id=${encodeURIComponent(placeId)}`);
  if (error) throw error;
  const r = data?.result;
  if (!r) throw new Error('place not found');
  return {
    lat: r.geometry.location.lat,
    lng: r.geometry.location.lng,
    formatted: r.formatted_address,
  };
}

export async function directionsMiles(
  origin: string,
  destination: string,
): Promise<{ miles: number; minutes: number }> {
  const { data, error } = await supabase.functions.invoke(
    `${FN}?op=directions&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}`,
  );
  if (error) throw error;
  const leg = data?.routes?.[0]?.legs?.[0];
  if (!leg) throw new Error('no route');
  return {
    miles: leg.distance.value / 1609.344,
    minutes: leg.duration.value / 60,
  };
}
