import { Alert } from 'react-native';
import { router } from 'expo-router';
import { Screen, Header } from '@/components/ui';
import { RideForm } from '@/components/ride/ride-form';
import { useCreateRide } from '@/hooks/useRides';

export default function NewRide() {
  const createRide = useCreateRide();

  return (
    <Screen scroll header={<Header variant="close" />}>
      <RideForm
        submitLabel="Create ride"
        submitLoading={createRide.isPending}
        onSubmit={async (r) => {
          try {
            await createRide.mutateAsync({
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
            console.warn('[createRide] failed:', e);
            Alert.alert('Could not create ride', e instanceof Error ? e.message : 'Unknown error');
          }
        }}
      />
    </Screen>
  );
}
