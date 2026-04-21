import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, Header, Text } from '@/components/ui';
import { RideForm, type RideFormInitial } from '@/components/ride/ride-form';
import { useRide, useRideParticipants, useUpdateRide } from '@/hooks/useRides';

export default function EditRide() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: ride, isLoading } = useRide(id);
  const { data: participants } = useRideParticipants(id);
  const update = useUpdateRide();

  if (isLoading || !ride) {
    return (
      <Screen header={<Header variant="back" />}>
        <Text variant="muted">Loading…</Text>
      </Screen>
    );
  }

  const initial: RideFormInitial = {
    origin_label: ride.origin_label ?? '',
    dest_label: ride.dest_label,
    distance: String(ride.distance_mi),
    vehicle_id: ride.vehicle_id ?? undefined,
    custom_mpg: String(ride.mpg_snapshot),
    price_per_gal: String(ride.price_per_gal),
    passenger_ids: (participants ?? []).map((p) => p.passenger_id),
    scheduled_for: new Date(ride.scheduled_for),
    tolls: Number(ride.tolls_amount) > 0 ? String(ride.tolls_amount) : '',
    extras: Number(ride.extras_amount) > 0 ? String(ride.extras_amount) : '',
  };

  return (
    <Screen scroll header={<Header variant="back" title="Edit ride" />}>
      <RideForm
        initial={initial}
        submitLabel="Save changes"
        submitLoading={update.isPending}
        onSubmit={async (r) => {
          try {
            await update.mutateAsync({
              id,
              origin_label: r.origin_label || undefined,
              dest_label: r.dest_label,
              distance_mi: r.distance_mi,
              mpg_snapshot: r.mpg_snapshot,
              price_per_gal: r.price_per_gal,
              total_cost: r.total_cost,
              per_passenger: r.per_passenger,
              vehicle_id: r.vehicle_id,
              passenger_ids: r.passenger_ids,
              scheduled_for: r.scheduled_for.toISOString(),
              tolls_amount: r.tolls_amount,
              extras_amount: r.extras_amount,
            });
            router.back();
          } catch (e: unknown) {
            console.warn('[updateRide] failed:', e);
            Alert.alert('Could not save changes', e instanceof Error ? e.message : 'Unknown error');
          }
        }}
      />
    </Screen>
  );
}
