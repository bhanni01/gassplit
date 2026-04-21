import { useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Text, Input, Button, Card, Header } from '@/components/ui';
import { useUpsertVehicle } from '@/hooks/useVehicles';
import { listYears, listMakes, listModels, listVehicleOptions, getCombinedMpg } from '@/lib/mpg';

type Mode = 'lookup' | 'manual';

export default function NewVehicle() {
  const [mode, setMode] = useState<Mode>('lookup');
  const [nickname, setNickname] = useState('');
  const [year, setYear] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [mpg, setMpg] = useState('');
  const [looking, setLooking] = useState(false);
  const upsert = useUpsertVehicle();

  async function handleLookup() {
    if (!year || !make || !model) {
      Alert.alert('Missing info', 'Enter year, make, and model to look up MPG.');
      return;
    }
    setLooking(true);
    try {
      const opts = await listVehicleOptions(year, make, model);
      if (opts.length === 0) throw new Error('No match at fueleconomy.gov');
      const first = opts[0];
      const combined = await getCombinedMpg(first.id);
      setMpg(String(combined));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Lookup failed';
      Alert.alert('Lookup failed', `${msg}. Try entering MPG manually.`);
    } finally {
      setLooking(false);
    }
  }

  async function handleSave() {
    const mpgNum = Number(mpg);
    if (!Number.isFinite(mpgNum) || mpgNum <= 0) {
      Alert.alert('Invalid MPG', 'Enter a positive number.');
      return;
    }
    try {
      await upsert.mutateAsync({
        nickname: nickname || null,
        year: year ? Number(year) : null,
        make: make || null,
        model: model || null,
        mpg: mpgNum,
      });
      router.back();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Save failed';
      Alert.alert('Could not save', msg);
    }
  }

  return (
    <Screen scroll header={<Header variant="close" />}>
      <View className="gap-6">
        <View className="gap-2">
          <Text variant="display">Add vehicle</Text>
          <Text variant="muted">Look up MPG automatically, or enter it yourself.</Text>
        </View>

        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button
              label="Lookup"
              variant={mode === 'lookup' ? 'primary' : 'secondary'}
              onPress={() => setMode('lookup')}
            />
          </View>
          <View className="flex-1">
            <Button
              label="Manual"
              variant={mode === 'manual' ? 'primary' : 'secondary'}
              onPress={() => setMode('manual')}
            />
          </View>
        </View>

        <Card className="gap-4">
          <Input label="Nickname (optional)" value={nickname} onChangeText={setNickname} placeholder="My Civic" />
          <Input label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" placeholder="2020" />
          <Input label="Make" value={make} onChangeText={setMake} placeholder="Honda" />
          <Input label="Model" value={model} onChangeText={setModel} placeholder="Civic" />
          {mode === 'lookup' ? (
            <Button label="Look up MPG" variant="secondary" onPress={handleLookup} loading={looking} />
          ) : null}
          <Input label="Combined MPG" value={mpg} onChangeText={setMpg} keyboardType="decimal-pad" placeholder="34" />
        </Card>

        <Button label="Save vehicle" onPress={handleSave} loading={upsert.isPending} />
      </View>
    </Screen>
  );
}
