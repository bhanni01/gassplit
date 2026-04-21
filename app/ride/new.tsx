import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Text, Input, Button, Card, Divider } from '@/components/ui';
import { useVehicles } from '@/hooks/useVehicles';
import { useFriends } from '@/hooks/useFriends';
import { useCreateRide } from '@/hooks/useRides';
import { calculateRideCost } from '@/lib/cost';

export default function NewRide() {
  const { data: vehicles } = useVehicles();
  const { data: friends } = useFriends();
  const createRide = useCreateRide();

  const [destLabel, setDestLabel] = useState('');
  const [distance, setDistance] = useState('');
  const [vehicleId, setVehicleId] = useState<string | undefined>();
  const [customMpg, setCustomMpg] = useState('');
  const [pricePerGal, setPricePerGal] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const vehicle = vehicles?.find((v) => v.id === vehicleId);
  const mpgEffective = vehicle ? vehicle.mpg : Number(customMpg);

  const preview = useMemo(() => {
    const d = Number(distance);
    const p = Number(pricePerGal);
    const passCount = selected.size;
    if (
      !Number.isFinite(d) ||
      d <= 0 ||
      !Number.isFinite(mpgEffective) ||
      mpgEffective <= 0 ||
      !Number.isFinite(p) ||
      p < 0 ||
      passCount < 1
    ) {
      return null;
    }
    try {
      return calculateRideCost({
        distanceMi: d,
        mpg: mpgEffective,
        pricePerGal: p,
        passengerCount: passCount,
      });
    } catch {
      return null;
    }
  }, [distance, mpgEffective, pricePerGal, selected.size]);

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleCreate() {
    if (!destLabel.trim()) return Alert.alert('Missing destination');
    if (!preview) return Alert.alert('Complete all fields', 'Distance, MPG, price, and at least one passenger.');
    try {
      await createRide.mutateAsync({
        dest_label: destLabel.trim(),
        distance_mi: Number(distance),
        mpg_snapshot: mpgEffective,
        price_per_gal: Number(pricePerGal),
        total_cost: preview.totalCost,
        vehicle_id: vehicleId,
        passenger_ids: Array.from(selected),
        per_passenger: preview.perPassenger,
      });
      router.back();
    } catch (e: unknown) {
      console.warn('[createRide] failed:', e);
      const msg = e instanceof Error ? e.message : 'Failed to create ride';
      Alert.alert('Could not create ride', msg);
    }
  }

  return (
    <Screen scroll>
      <View className="gap-6">
        <View className="gap-2">
          <Text variant="display">New ride</Text>
          <Text variant="muted">Enter trip details. Passengers will be notified.</Text>
        </View>

        <Card className="gap-4">
          <Input label="Destination" value={destLabel} onChangeText={setDestLabel} placeholder="Portland, OR" />
          <Input label="Distance (mi)" value={distance} onChangeText={setDistance} keyboardType="decimal-pad" placeholder="340" />
        </Card>

        <View className="gap-3">
          <Text variant="label">Vehicle</Text>
          {vehicles && vehicles.length > 0 ? (
            vehicles.map((v) => (
              <Pressable key={v.id} onPress={() => setVehicleId(v.id === vehicleId ? undefined : v.id)}>
                <Card
                  className={`flex-row items-center justify-between ${
                    v.id === vehicleId ? 'border-ink dark:border-paper' : ''
                  }`}
                >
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
        </Card>

        <View className="gap-3">
          <Text variant="label">Passengers</Text>
          {!friends || friends.length === 0 ? (
            <Text variant="muted">Add friends first to invite them.</Text>
          ) : (
            <FlatList
              data={friends}
              scrollEnabled={false}
              keyExtractor={(f) => f.id}
              ItemSeparatorComponent={() => <View className="h-2" />}
              renderItem={({ item }) => {
                const on = selected.has(item.id);
                return (
                  <Pressable onPress={() => toggle(item.id)}>
                    <Card
                      className={`flex-row items-center justify-between ${
                        on ? 'border-ink dark:border-paper' : ''
                      }`}
                    >
                      <Text variant="body">{item.display_name ?? item.friend_code}</Text>
                      <Text variant="body">{on ? '✓' : ''}</Text>
                    </Card>
                  </Pressable>
                );
              }}
            />
          )}
        </View>

        <Divider />

        <Card className="gap-2">
          <Text variant="label">Preview</Text>
          {preview ? (
            <>
              <View className="flex-row justify-between">
                <Text variant="muted">Gallons</Text>
                <Text variant="body">{preview.gallons.toFixed(2)}</Text>
              </View>
              <View className="flex-row justify-between">
                <Text variant="muted">Total</Text>
                <Text variant="body">${preview.totalCost.toFixed(2)}</Text>
              </View>
              <View className="flex-row justify-between">
                <Text variant="muted">Per passenger</Text>
                <Text variant="title">${preview.perPassenger.toFixed(2)}</Text>
              </View>
            </>
          ) : (
            <Text variant="muted">Fill in distance, MPG, price, and passengers.</Text>
          )}
        </Card>

        <Button label="Create ride" onPress={handleCreate} loading={createRide.isPending} />
      </View>
    </Screen>
  );
}
