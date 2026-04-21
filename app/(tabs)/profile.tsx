import { FlatList, Pressable, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Screen, Text, Button, Card, Divider } from '@/components/ui';
import { useProfile } from '@/hooks/useProfile';
import { useVehicles } from '@/hooks/useVehicles';
import { useSession } from '@/stores/session';

export default function ProfileScreen() {
  const { data: profile } = useProfile();
  const { data: vehicles } = useVehicles();
  const signOut = useSession((s) => s.signOut);
  const router = useRouter();

  return (
    <Screen padded={false}>
      <View className="px-6 pt-4 pb-3">
        <Text variant="display">Profile</Text>
      </View>

      <View className="px-6 pb-4 gap-3">
        <Card className="gap-1">
          <Text variant="label">Name</Text>
          <Text variant="title">{profile?.display_name ?? '—'}</Text>
          <Text variant="muted">Code: {profile?.friend_code}</Text>
        </Card>
      </View>

      <Divider />

      <View className="px-6 pt-4 flex-row items-center justify-between">
        <Text variant="label">Saved vehicles</Text>
        <Pressable onPress={() => router.push('/vehicle/new')}>
          <Text variant="body" className="font-semibold">+ Add</Text>
        </Pressable>
      </View>

      {!vehicles || vehicles.length === 0 ? (
        <View className="p-6"><Text variant="muted">No vehicles saved.</Text></View>
      ) : (
        <FlatList
          data={vehicles}
          keyExtractor={(v) => v.id}
          contentContainerStyle={{ padding: 24, gap: 8 }}
          renderItem={({ item }) => (
            <Link href={{ pathname: '/vehicle/[id]', params: { id: item.id } }} asChild>
              <Pressable>
                <Card className="flex-row items-center justify-between">
                  <View>
                    <Text variant="body">{item.nickname ?? (`${item.year ?? ''} ${item.make ?? ''} ${item.model ?? ''}`.trim() || 'Vehicle')}</Text>
                    <Text variant="muted">{Number(item.mpg).toFixed(0)} mpg</Text>
                  </View>
                </Card>
              </Pressable>
            </Link>
          )}
        />
      )}

      <View className="px-6 py-6">
        <Button label="Sign out" variant="secondary" onPress={signOut} />
      </View>
    </Screen>
  );
}
