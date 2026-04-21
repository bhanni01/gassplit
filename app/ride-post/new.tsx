import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Text, Input, Button, Card, Header, DateTimeField, Divider } from '@/components/ui';
import { useCreateRidePost } from '@/hooks/useRidePosts';
import { useVehicles } from '@/hooks/useVehicles';
import { calculateRideCost } from '@/lib/cost';

export default function NewRidePost() {
  const create = useCreateRidePost();
  const { data: vehicles } = useVehicles();

  const [originLabel, setOriginLabel] = useState('');
  const [destLabel, setDestLabel] = useState('');
  const [scheduledFor, setScheduledFor] = useState<Date>(new Date());
  const [distance, setDistance] = useState('');
  const [vehicleId, setVehicleId] = useState<string | undefined>();
  const [customMpg, setCustomMpg] = useState('');
  const [pricePerGal, setPricePerGal] = useState('');
  const [maxSeats, setMaxSeats] = useState('');
  const [notes, setNotes] = useState('');
  const [tolls, setTolls] = useState('');
  const [extras, setExtras] = useState('');

  const vehicle = vehicles?.find((v) => v.id === vehicleId);
  const mpgEffective = vehicle ? vehicle.mpg : Number(customMpg);
  const seats = Number(maxSeats);
  const tollsNum = Number(tolls) || 0;
  const extrasNum = Number(extras) || 0;

  // Preview cost split across the *max* seats so the creator sees the
  // best-case (fully-booked) per-person number up-front.
  const preview = useMemo(() => {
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
  }, [distance, mpgEffective, pricePerGal, seats, tollsNum, extrasNum]);

  const canSubmit = !!(
    destLabel.trim() &&
    Number(distance) > 0 &&
    mpgEffective > 0 &&
    Number(pricePerGal) >= 0 &&
    Number.isInteger(seats) && seats > 0 &&
    preview
  );

  async function handleSubmit() {
    if (!canSubmit || !preview) {
      Alert.alert('Complete all fields', 'Destination, distance, MPG, price, and seat count are required.');
      return;
    }
    try {
      await create.mutateAsync({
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
          <Text variant="muted">You're driving. Friends can join — cost splits live as seats fill.</Text>
        </View>

        <Card className="gap-4">
          <Input label="From" value={originLabel} onChangeText={setOriginLabel} placeholder="Seattle, WA" />
          <Input label="To" value={destLabel} onChangeText={setDestLabel} placeholder="Portland, OR" />
          <DateTimeField label="When" value={scheduledFor} onChange={setScheduledFor} />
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

        <Button label="Post" onPress={handleSubmit} loading={create.isPending} disabled={!canSubmit} />
      </View>
    </Screen>
  );
}
