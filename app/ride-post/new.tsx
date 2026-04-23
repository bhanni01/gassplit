import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Text, Input, Button, Card, Header, DateTimeField, Divider } from '@/components/ui';
import { useCreateRidePost, useCreateDriverWantedPost } from '@/hooks/useRidePosts';
import { useVehicles } from '@/hooks/useVehicles';
import { useFriends } from '@/hooks/useFriends';
import { calculateRideCost, ESTIMATED_MPG } from '@/lib/cost';
import type { RidePostKind } from '@/types/db';

export default function NewRidePost() {
  const createDriverMode = useCreateRidePost();
  const createPassengerMode = useCreateDriverWantedPost();
  const { data: vehicles } = useVehicles();
  const { data: friends } = useFriends();

  const [kind, setKind] = useState<RidePostKind>('passengers_wanted');

  // Shared fields (both modes)
  const [originLabel, setOriginLabel] = useState('');
  const [destLabel, setDestLabel] = useState('');
  const [scheduledFor, setScheduledFor] = useState<Date>(new Date());
  const [notes, setNotes] = useState('');

  // Driver-mode (passengers_wanted) fields
  const [distance, setDistance] = useState('');
  const [vehicleId, setVehicleId] = useState<string | undefined>();
  const [customMpg, setCustomMpg] = useState('');
  const [pricePerGal, setPricePerGal] = useState('');
  const [maxSeats, setMaxSeats] = useState('');
  const [tolls, setTolls] = useState('');
  const [extras, setExtras] = useState('');

  // Passenger-mode (driver_wanted) fields
  const [invited, setInvited] = useState<Set<string>>(new Set());
  const [dwDistance, setDwDistance] = useState('');
  const [dwPrice, setDwPrice] = useState('');
  const [dwTolls, setDwTolls] = useState('');
  const [dwExtras, setDwExtras] = useState('');

  const vehicle = vehicles?.find((v) => v.id === vehicleId);
  const mpgEffective = vehicle ? vehicle.mpg : Number(customMpg);
  const seats = Number(maxSeats);
  const tollsNum = Number(tolls) || 0;
  const extrasNum = Number(extras) || 0;

  const preview = useMemo(() => {
    if (kind !== 'passengers_wanted') return null;
    const d = Number(distance);
    const p = Number(pricePerGal);
    if (
      !Number.isFinite(d) || d <= 0 ||
      !Number.isFinite(mpgEffective) || mpgEffective <= 0 ||
      !Number.isFinite(p) || p < 0 ||
      !Number.isInteger(seats) || seats < 1
    ) return null;
    try {
      return calculateRideCost({
        distanceMi: d, mpg: mpgEffective, pricePerGal: p, passengerCount: seats,
        extrasTotal: tollsNum + extrasNum,
      });
    } catch {
      return null;
    }
  }, [kind, distance, mpgEffective, pricePerGal, seats, tollsNum, extrasNum]);

  // Driver-wanted preview: estimates per-person cost using ESTIMATED_MPG
  // and the number of invited passengers + the poster (+1).
  const dwTollsNum = Number(dwTolls) || 0;
  const dwExtrasNum = Number(dwExtras) || 0;
  const dwPreview = useMemo(() => {
    if (kind !== 'driver_wanted') return null;
    const d = Number(dwDistance);
    const p = Number(dwPrice);
    const passCount = invited.size + 1; // poster + invitees
    if (!Number.isFinite(d) || d <= 0 || !Number.isFinite(p) || p < 0) return null;
    try {
      return calculateRideCost({
        distanceMi: d,
        mpg: ESTIMATED_MPG,
        pricePerGal: p,
        passengerCount: passCount,
        extrasTotal: dwTollsNum + dwExtrasNum,
      });
    } catch {
      return null;
    }
  }, [kind, dwDistance, dwPrice, invited.size, dwTollsNum, dwExtrasNum]);

  function toggleInvite(id: string) {
    setInvited((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const canSubmitDriverMode =
    destLabel.trim() &&
    Number(distance) > 0 &&
    mpgEffective > 0 &&
    Number(pricePerGal) >= 0 &&
    Number.isInteger(seats) && seats > 0 &&
    preview;

  const canSubmitPassengerMode = destLabel.trim().length > 0;

  const canSubmit = kind === 'passengers_wanted' ? !!canSubmitDriverMode : !!canSubmitPassengerMode;
  const submitting = createDriverMode.isPending || createPassengerMode.isPending;

  async function handleSubmit() {
    if (!canSubmit) {
      Alert.alert('Complete all fields');
      return;
    }
    try {
      if (kind === 'passengers_wanted') {
        await createDriverMode.mutateAsync({
          kind: 'passengers_wanted',
          origin_label: originLabel.trim() || undefined,
          dest_label: destLabel.trim(),
          scheduled_for: scheduledFor.toISOString(),
          notes: notes.trim() || undefined,
          distance_mi: Number(distance),
          mpg: mpgEffective,
          price_per_gal: Number(pricePerGal),
          max_seats: seats,
          tolls_amount: tollsNum,
          extras_amount: extrasNum,
        });
      } else {
        await createPassengerMode.mutateAsync({
          origin_label: originLabel.trim() || undefined,
          dest_label: destLabel.trim(),
          scheduled_for: scheduledFor.toISOString(),
          notes: notes.trim() || undefined,
          invited_user_ids: Array.from(invited),
          distance_mi: Number(dwDistance) > 0 ? Number(dwDistance) : undefined,
          price_per_gal: Number(dwPrice) >= 0 && dwPrice ? Number(dwPrice) : undefined,
          tolls_amount: dwTollsNum,
          extras_amount: dwExtrasNum,
        });
      }
      router.back();
    } catch (e: unknown) {
      Alert.alert('Could not post', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  return (
    <Screen scroll header={<Header variant="close" />}>
      <View className="gap-6">
        <View className="gap-2">
          <Text variant="display">Post open ride</Text>
          <Text variant="muted">
            {kind === 'passengers_wanted'
              ? "You're driving. Friends can join — cost splits live."
              : "Looking for a driver. Invite friends who want to go too."}
          </Text>
        </View>

        <View className="gap-3">
          <Text variant="label">I am</Text>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button
                label="Driving"
                variant={kind === 'passengers_wanted' ? 'primary' : 'secondary'}
                onPress={() => setKind('passengers_wanted')}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Looking for driver"
                variant={kind === 'driver_wanted' ? 'primary' : 'secondary'}
                onPress={() => setKind('driver_wanted')}
              />
            </View>
          </View>
        </View>

        <Card className="gap-4">
          <Input label="From" value={originLabel} onChangeText={setOriginLabel} placeholder="Seattle, WA" />
          <Input label="To" value={destLabel} onChangeText={setDestLabel} placeholder="Portland, OR" />
          <DateTimeField label="When" value={scheduledFor} onChange={setScheduledFor} />
        </Card>

        {kind === 'passengers_wanted' ? (
          <>
            <Card className="gap-4">
              <Input label="Distance (mi)" value={distance} onChangeText={setDistance} keyboardType="decimal-pad" placeholder="340" />
            </Card>

            <View className="gap-3">
              <Text variant="label">Vehicle</Text>
              {vehicles && vehicles.length > 0 ? (
                vehicles.map((v) => (
                  <Pressable key={v.id} onPress={() => setVehicleId(v.id === vehicleId ? undefined : v.id)}>
                    <Card className={`flex-row items-center justify-between ${v.id === vehicleId ? 'border-ink dark:border-paper' : ''}`}>
                      <View>
                        <Text variant="body">{v.nickname ?? (`${v.year ?? ''} ${v.make ?? ''} ${v.model ?? ''}`.trim() || 'Vehicle')}</Text>
                        <Text variant="muted">{Number(v.mpg).toFixed(0)} mpg</Text>
                      </View>
                      {v.id === vehicleId ? <Text variant="body">✓</Text> : null}
                    </Card>
                  </Pressable>
                ))
              ) : (
                <Text variant="muted">No saved vehicles — enter MPG manually below.</Text>
              )}
              {!vehicleId ? (
                <Input label="Or enter MPG" value={customMpg} onChangeText={setCustomMpg} keyboardType="decimal-pad" placeholder="30" />
              ) : null}
            </View>

            <Card className="gap-4">
              <Input label="Gas price ($/gal)" value={pricePerGal} onChangeText={setPricePerGal} keyboardType="decimal-pad" placeholder="4.50" />
              <Input label="Tolls (optional)" value={tolls} onChangeText={setTolls} keyboardType="decimal-pad" placeholder="0" />
              <Input label="Extras (optional)" value={extras} onChangeText={setExtras} keyboardType="decimal-pad" placeholder="0" />
              <Input label="Available seats" value={maxSeats} onChangeText={setMaxSeats} keyboardType="number-pad" placeholder="3" />
              <Input label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Leaving early, need to be back by 6pm" multiline />
            </Card>

            <Divider />

            <Card className="gap-2">
              <Text variant="label">Cost preview (if fully booked)</Text>
              {preview ? (
                <>
                  <View className="flex-row justify-between">
                    <Text variant="muted">Total</Text>
                    <Text variant="body">${preview.totalCost}</Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text variant="muted">Per passenger</Text>
                    <Text variant="title">${preview.perPassenger}</Text>
                  </View>
                </>
              ) : (
                <Text variant="muted">Fill in distance, MPG, price, and seats.</Text>
              )}
            </Card>
          </>
        ) : (
          <>
            <Card className="gap-4">
              <Input label="Distance (mi, optional)" value={dwDistance} onChangeText={setDwDistance} keyboardType="decimal-pad" placeholder="340" />
              <Input label="Gas price ($/gal, optional)" value={dwPrice} onChangeText={setDwPrice} keyboardType="decimal-pad" placeholder="4.50" />
              <Input label="Tolls (optional)" value={dwTolls} onChangeText={setDwTolls} keyboardType="decimal-pad" placeholder="0" />
              <Input label="Extras (optional)" value={dwExtras} onChangeText={setDwExtras} keyboardType="decimal-pad" placeholder="0" />
              <Input label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Flexible on time, can chip in for gas" multiline />
            </Card>

            <View className="gap-3">
              <Text variant="label">Invite friends (optional)</Text>
              <Text variant="muted">They'll get an invitation they can accept or decline.</Text>
              {!friends || friends.length === 0 ? (
                <Text variant="muted">You don't have any friends yet.</Text>
              ) : (
                friends.map((f) => {
                  const on = invited.has(f.id);
                  return (
                    <Pressable key={f.id} onPress={() => toggleInvite(f.id)}>
                      <Card className={`flex-row items-center justify-between ${on ? 'border-ink dark:border-paper' : ''}`}>
                        <Text variant="body">{f.display_name ?? f.friend_code}</Text>
                        <Text variant="body">{on ? '✓' : ''}</Text>
                      </Card>
                    </Pressable>
                  );
                })
              )}
            </View>

            {dwPreview ? (
              <>
                <Divider />
                <Card className="gap-2">
                  <Text variant="label">Estimated cost each</Text>
                  <Text variant="muted">
                    Based on {ESTIMATED_MPG} mpg (approx) and {invited.size + 1} people going.
                    Actual MPG is set when a driver joins.
                  </Text>
                  <View className="flex-row justify-between">
                    <Text variant="muted">Total</Text>
                    <Text variant="body">${dwPreview.totalCost}</Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text variant="muted">Per person</Text>
                    <Text variant="title">~${dwPreview.perPassenger}</Text>
                  </View>
                </Card>
              </>
            ) : null}
          </>
        )}

        <Button label="Post" onPress={handleSubmit} loading={submitting} disabled={!canSubmit} />
      </View>
    </Screen>
  );
}
