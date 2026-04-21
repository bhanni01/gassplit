import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, Text, Input, Button, Card, Header } from '@/components/ui';
import { useVehicle, useUpsertVehicle, useDeleteVehicle } from '@/hooks/useVehicles';

export default function EditVehicle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: vehicle, isLoading } = useVehicle(id);
  const upsert = useUpsertVehicle();
  const del = useDeleteVehicle();

  const [nickname, setNickname] = useState('');
  const [year, setYear] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [mpg, setMpg] = useState('');

  useEffect(() => {
    if (!vehicle) return;
    setNickname(vehicle.nickname ?? '');
    setYear(vehicle.year ? String(vehicle.year) : '');
    setMake(vehicle.make ?? '');
    setModel(vehicle.model ?? '');
    setMpg(String(vehicle.mpg));
  }, [vehicle]);

  async function handleSave() {
    const mpgNum = Number(mpg);
    if (!Number.isFinite(mpgNum) || mpgNum <= 0) {
      Alert.alert('Invalid MPG', 'Enter a positive number.');
      return;
    }
    await upsert.mutateAsync({
      id,
      nickname: nickname || null,
      year: year ? Number(year) : null,
      make: make || null,
      model: model || null,
      mpg: mpgNum,
    });
    router.back();
  }

  async function handleDelete() {
    Alert.alert('Delete vehicle?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await del.mutateAsync(id);
          router.back();
        },
      },
    ]);
  }

  if (isLoading) return <Screen header={<Header variant="back" />}><Text variant="muted">Loading…</Text></Screen>;

  return (
    <Screen scroll header={<Header variant="back" />}>
      <View className="gap-6">
        <Text variant="display">Edit vehicle</Text>
        <Card className="gap-4">
          <Input label="Nickname" value={nickname} onChangeText={setNickname} />
          <Input label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" />
          <Input label="Make" value={make} onChangeText={setMake} />
          <Input label="Model" value={model} onChangeText={setModel} />
          <Input label="Combined MPG" value={mpg} onChangeText={setMpg} keyboardType="decimal-pad" />
        </Card>
        <Button label="Save" onPress={handleSave} loading={upsert.isPending} />
        <Button label="Delete" variant="ghost" onPress={handleDelete} />
      </View>
    </Screen>
  );
}
