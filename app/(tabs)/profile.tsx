import { useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Screen, Text, Input, Button, Card, Divider, Avatar } from '@/components/ui';
import { useProfile, useUpdateProfile } from '@/hooks/useProfile';
import { useVehicles } from '@/hooks/useVehicles';
import { useSession } from '@/stores/session';
import { pickAndUploadAvatar } from '@/lib/avatar';

export default function ProfileScreen() {
  const { data: profile } = useProfile();
  const { data: vehicles } = useVehicles();
  const updateProfile = useUpdateProfile();
  const signOut = useSession((s) => s.signOut);
  const userId = useSession((s) => s.user?.id);
  const router = useRouter();

  const [name, setName] = useState('');
  const [editing, setEditing] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useEffect(() => {
    if (!editing) setName(profile?.display_name ?? '');
  }, [profile?.display_name, editing]);

  async function handleSaveName() {
    await updateProfile.mutateAsync({ display_name: name.trim() || null });
    setEditing(false);
  }

  async function handleChangePhoto() {
    if (!userId) return;
    setUploadingPhoto(true);
    try {
      const url = await pickAndUploadAvatar(userId);
      if (url) {
        await updateProfile.mutateAsync({ avatar_url: url });
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not upload photo';
      if (!/denied|cancel/i.test(msg)) Alert.alert('Photo upload failed', msg);
    } finally {
      setUploadingPhoto(false);
    }
  }

  return (
    <Screen padded={false}>
      <View className="px-6 pt-4 pb-3">
        <Text variant="display">Profile</Text>
      </View>

      <View className="px-6 pb-4 gap-3">
        <Card className="gap-3 items-center">
          <Pressable onPress={handleChangePhoto} disabled={uploadingPhoto}>
            <Avatar
              url={profile?.avatar_url}
              name={profile?.display_name}
              seed={profile?.id}
              size={96}
            />
          </Pressable>
          <Pressable onPress={handleChangePhoto} disabled={uploadingPhoto}>
            <Text variant="muted" className="text-center">
              {uploadingPhoto
                ? 'Uploading…'
                : profile?.avatar_url ? 'Change photo' : 'Add photo'}
            </Text>
          </Pressable>
        </Card>

        <Card className="gap-3">
          <Text variant="label">Name</Text>
          {editing ? (
            <>
              <Input value={name} onChangeText={setName} placeholder="Your name" />
              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Button label="Save" onPress={handleSaveName} loading={updateProfile.isPending} />
                </View>
                <View className="flex-1">
                  <Button
                    label="Cancel"
                    variant="secondary"
                    onPress={() => {
                      setName(profile?.display_name ?? '');
                      setEditing(false);
                    }}
                  />
                </View>
              </View>
            </>
          ) : (
            <View className="flex-row items-center justify-between">
              <View>
                <Text variant="title">{profile?.display_name ?? 'Not set'}</Text>
                <Text variant="muted">Code: {profile?.friend_code}</Text>
              </View>
              <Pressable onPress={() => setEditing(true)}>
                <Text variant="body" className="font-semibold">Edit</Text>
              </Pressable>
            </View>
          )}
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
