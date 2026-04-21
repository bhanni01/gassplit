// Deno Edge Function — called from a Postgres webhook on ride_participants insert,
// or directly from the client. Fetches each new passenger's expo_push_token
// and POSTs to Expo's push service.
//
// Deploy with:
//   supabase functions deploy notify-ride-participants
//
// Invocation payload (Supabase DB webhook "insert" shape):
//   { "type": "INSERT", "table": "ride_participants", "record": { ride_id, passenger_id, share_amount, ... } }

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type Payload = {
  type: string;
  table: string;
  record: {
    ride_id: string;
    passenger_id: string;
    share_amount: number;
  };
};

type ExpoPushMessage = {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
};

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
);

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  let payload: Payload;
  try {
    payload = await req.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  if (payload.type !== 'INSERT' || payload.table !== 'ride_participants') {
    return new Response(JSON.stringify({ skipped: true }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { ride_id, passenger_id, share_amount } = payload.record;

  const [{ data: ride }, { data: passenger }] = await Promise.all([
    supabase.from('rides').select('dest_label, ride_code').eq('id', ride_id).single(),
    supabase.from('profiles').select('expo_push_token').eq('id', passenger_id).single(),
  ]);

  if (!ride || !passenger?.expo_push_token) {
    return new Response(JSON.stringify({ delivered: false }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const msg: ExpoPushMessage = {
    to: passenger.expo_push_token,
    title: `GasSplit · ${ride.dest_label}`,
    body: `You owe $${Number(share_amount).toFixed(2)} for the trip.`,
    data: { rideId: ride_id, code: ride.ride_code },
  };

  const pushRes = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(msg),
  });

  const pushJson = await pushRes.json();

  await supabase
    .from('ride_participants')
    .update({ notified_at: new Date().toISOString() })
    .eq('ride_id', ride_id)
    .eq('passenger_id', passenger_id);

  return new Response(JSON.stringify({ delivered: true, expo: pushJson }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
