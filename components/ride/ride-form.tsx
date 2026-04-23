import { useMemo, useState, useEffect } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, Input, Button, Card, Divider, DateTimeField } from '@/components/ui';

const ACCENT = '#60B0F0';
import { useVehicles } from '@/hooks/useVehicles';
import { useFriends } from '@/hooks/useFriends';
import { calculateRideCost } from '@/lib/cost';

export type RideFormInitial = {
  origin_label: string;
  dest_label: string;
  distance: string;
  vehicle_id?: string;
  custom_mpg: string;
  price_per_gal: string;
  passenger_ids: string[];
  scheduled_for: Date;
  tolls: string;
  extras: string;
};

export type RideFormResult = {
  origin_label: string;
  dest_label: string;
  distance_mi: number;
  mpg_snapshot: number;
  price_per_gal: number;
  total_cost: number;
  per_passenger: number;
  vehicle_id?: string;
  passenger_ids: string[];
  scheduled_for: Date;
  tolls_amount: number;
  extras_amount: number;
};

type Props = {
  initial?: Partial<RideFormInitial>;
  submitLabel: string;
  submitLoading?: boolean;
  onSubmit: (result: RideFormResult) => void;
};

export function RideForm({ initial, submitLabel, submitLoading, onSubmit }: Props) {
  const { data: vehicles } = useVehicles();
  const { data: friends } = useFriends();

  const [originLabel, setOriginLabel] = useState(initial?.origin_label ?? '');
  const [destLabel, setDestLabel] = useState(initial?.dest_label ?? '');
  const [distance, setDistance] = useState(initial?.distance ?? '');
  const [vehicleId, setVehicleId] = useState<string | undefined>(initial?.vehicle_id);
  const [customMpg, setCustomMpg] = useState(initial?.custom_mpg ?? '');
  const [pricePerGal, setPricePerGal] = useState(initial?.price_per_gal ?? '');
  const [selected, setSelected] = useState<Set<string>>(new Set(initial?.passenger_ids ?? []));
  const [scheduledFor, setScheduledFor] = useState<Date>(initial?.scheduled_for ?? new Date());
  const [tolls, setTolls] = useState(initial?.tolls ?? '');
  const [extras, setExtras] = useState(initial?.extras ?? '');

  // Keep selection in sync if initial changes (e.g. after async fetch on edit)
  useEffect(() => {
    if (initial?.passenger_ids) setSelected(new Set(initial.passenger_ids));
  }, [initial?.passenger_ids]);

  const vehicle = vehicles?.find((v) => v.id === vehicleId);
  const mpgEffective = vehicle ? vehicle.mpg : Number(customMpg);
  const tollsNum = Number(tolls) || 0;
  const extrasNum = Number(extras) || 0;

  const preview = useMemo(() => {
    const d = Number(distance);
    const p = Number(pricePerGal);
    const passCount = selected.size;
    if (
      !Number.isFinite(d) || d <= 0 ||
      !Number.isFinite(mpgEffective) || mpgEffective <= 0 ||
      !Number.isFinite(p) || p < 0 ||
      passCount < 1
    ) return null;
    try {
      return calculateRideCost({
        distanceMi: d, mpg: mpgEffective, pricePerGal: p, passengerCount: passCount,
        extrasTotal: tollsNum + extrasNum,
      });
    } catch {
      return null;
    }
  }, [distance, mpgEffective, pricePerGal, selected.size, tollsNum, extrasNum]);

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleSubmit() {
    if (!destLabel.trim() || !preview) return;
    onSubmit({
      origin_label: originLabel.trim(),
      dest_label: destLabel.trim(),
      distance_mi: Number(distance),
      mpg_snapshot: mpgEffective,
      price_per_gal: Number(pricePerGal),
      total_cost: preview.totalCost,
      per_passenger: preview.perPassenger,
      vehicle_id: vehicleId,
      passenger_ids: Array.from(selected),
      scheduled_for: scheduledFor,
      tolls_amount: tollsNum,
      extras_amount: extrasNum,
    });
  }

  const canSubmit = !!(destLabel.trim() && preview);

  return (
    <View className="gap-6">
      <Card className="gap-4">
        <Input label="From" value={originLabel} onChangeText={setOriginLabel} placeholder="Seattle, WA" />
        <Input label="To" value={destLabel} onChangeText={setDestLabel} placeholder="Portland, OR" />
        <Input label="Distance (mi)" value={distance} onChangeText={setDistance} keyboardType="decimal-pad" placeholder="340" />
        <DateTimeField label="When" value={scheduledFor} onChange={setScheduledFor} />
      </Card>

      <View className="gap-3">
        <Text variant="label">Vehicle</Text>
        {vehicles && vehicles.length > 0 ? (
          vehicles.map((v) => (
            <Pressable key={v.id} onPress={() => setVehicleId(v.id === vehicleId ? undefined : v.id)}>
              <Card
                style={v.id === vehicleId ? { borderColor: ACCENT, borderWidth: 2 } : undefined}
                className="flex-row items-center justify-between"
              >
                <View>
                  <Text variant="body">{v.nickname ?? (`${v.year ?? ''} ${v.make ?? ''} ${v.model ?? ''}`.trim() || 'Vehicle')}</Text>
                  <Text variant="muted">{Number(v.mpg).toFixed(0)} mpg</Text>
                </View>
                {v.id === vehicleId ? <Ionicons name="checkmark-circle" size={22} color={ACCENT} /> : null}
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
                    style={on ? { borderColor: ACCENT, borderWidth: 2 } : undefined}
                    className="flex-row items-center justify-between"
                  >
                    <Text variant="body">{item.display_name ?? `@${item.friend_code}`}</Text>
                    {on ? <Ionicons name="checkmark-circle" size={22} color={ACCENT} /> : null}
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
              <Text variant="body">${preview.totalCost}</Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text variant="muted">Per passenger</Text>
              <Text variant="title" style={{ color: ACCENT }}>
                ${preview.perPassenger}
              </Text>
            </View>
          </>
        ) : (
          <Text variant="muted">Fill in distance, MPG, price, and passengers.</Text>
        )}
      </Card>

      <Button label={submitLabel} onPress={handleSubmit} loading={submitLoading} disabled={!canSubmit} />
    </View>
  );
}
