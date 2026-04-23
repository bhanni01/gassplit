import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { Text, Input, Button, Card, Avatar } from '@/components/ui';
import { useProfile, useUpdateProfile } from '@/hooks/useProfile';
import { useVehicles } from '@/hooks/useVehicles';
import { useRides, useMyParticipations } from '@/hooks/useRides';
import { useSession } from '@/stores/session';
import { pickAndUploadAvatar } from '@/lib/avatar';

const HEADER_COLOR = '#3B5970';
const ACCENT = '#60B0F0';

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

function QuickAction({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} className="flex-1">
      <View
        style={{ borderColor: '#d9d6d0' }}
        className="h-20 rounded-2xl border items-center justify-center gap-1"
      >
        <Ionicons name={icon} size={22} color={ACCENT} />
        <Text style={{ color: ACCENT }} className="text-sm font-semibold">
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const { data: profile } = useProfile();
  const { data: vehicles } = useVehicles();
  const { data: rides } = useRides();
  const { data: myShares } = useMyParticipations();
  const updateProfile = useUpdateProfile();
  const signOut = useSession((s) => s.signOut);
  const userId = useSession((s) => s.user?.id);
  const router = useRouter();
  const scheme = useColorScheme();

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
      console.warn('[avatar] upload error', e);
      let msg = 'Could not upload photo';
      if (e instanceof Error) msg = e.message;
      else if (e && typeof e === 'object' && 'message' in e && typeof (e as { message: unknown }).message === 'string') {
        msg = (e as { message: string }).message;
      }
      if (!/denied|cancel/i.test(msg)) Alert.alert('Photo upload failed', msg);
    } finally {
      setUploadingPhoto(false);
    }
  }

  // Recent activity: most recent 6 rides, showing + collected (driver) or - owed (passenger)
  const recentActivity = useMemo(() => {
    const list = (rides ?? []).slice(0, 6);
    return list.map((r) => {
      const amDriver = r.driver_id === userId;
      const amount = amDriver ? Number(r.total_cost) : Number(myShares?.[r.id] ?? 0);
      return {
        id: r.id,
        dest: r.dest_label,
        origin: r.origin_label,
        date: r.scheduled_for,
        amount: Math.ceil(amount),
        amDriver,
      };
    });
  }, [rides, myShares, userId]);

  const paperBg = scheme === 'dark' ? '#0a0a0a' : '#EEEBE6';
  const insets = useSafeAreaInsets();
  // Arc-shaped header: rectangle on top + bottom edge that dips in the middle.
  // SVG path: M 0 0 L 100 0 L 100 Y_SIDES Q 50 Y_PEAK 0 Y_SIDES Z
  // Y_SIDES = where the arc starts on the sides; Y_PEAK = where the middle dips.
  const headerTopInset = insets.top;
  const headerContentHeight = 92; // name block
  const headerArcHeight = 52; // how deep the arc dips
  const headerHeight = headerTopInset + headerContentHeight + headerArcHeight;

  return (
    <View style={{ flex: 1, backgroundColor: paperBg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Arc header (inside ScrollView so avatar's negative margin overlaps cleanly) */}
        <View style={{ height: headerHeight }}>
          <Svg
            width="100%"
            height={headerHeight}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{ position: 'absolute', top: 0, left: 0 }}
          >
            <Path d="M 0 0 L 100 0 L 100 72 Q 50 108 0 72 Z" fill={HEADER_COLOR} />
          </Svg>
          <View
            style={{
              paddingTop: headerTopInset + 12,
              paddingHorizontal: 24,
            }}
          >
            <View className="flex-row items-start justify-between">
              <View>
                <Text style={{ color: '#EEEBE6', fontSize: 20, fontWeight: '700' }}>
                  {profile?.display_name ?? 'Profile'}
                </Text>
                <Text style={{ color: '#EEEBE6', opacity: 0.75 }}>
                  @{profile?.friend_code ?? '—'}
                </Text>
              </View>
              <Pressable
                onPress={() => router.push('/qr/share')}
                hitSlop={8}
                style={{
                  backgroundColor: 'rgba(238,235,230,0.15)',
                  height: 36,
                  width: 36,
                  borderRadius: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                accessibilityLabel="Show my QR code"
              >
                <Ionicons name="qr-code-outline" size={20} color="#EEEBE6" />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Floating avatar — overlaps arc bottom */}
        <View style={{ alignItems: 'center', marginTop: -56 }}>
          <Pressable
            onPress={handleChangePhoto}
            disabled={uploadingPhoto}
            style={{
              backgroundColor: paperBg,
              padding: 4,
              borderRadius: 100,
            }}
          >
            <Avatar
              url={profile?.avatar_url}
              name={profile?.display_name}
              seed={profile?.id}
              size={96}
            />
          </Pressable>
          <Pressable
            onPress={handleChangePhoto}
            disabled={uploadingPhoto}
            className="mt-2"
          >
            <Text variant="muted" className="text-xs">
              {uploadingPhoto
                ? 'Uploading…'
                : profile?.avatar_url ? 'Change photo' : 'Add photo'}
            </Text>
          </Pressable>
        </View>

        {/* Quick actions */}
        <View className="px-6 pt-5 flex-row gap-2">
          <QuickAction
            icon="create-outline"
            label="Edit"
            onPress={() => setEditing(true)}
          />
          <QuickAction
            icon="people-outline"
            label="Friends"
            onPress={() => router.push('/(tabs)/friends')}
          />
          <QuickAction
            icon="add"
            label="Vehicle"
            onPress={() => router.push('/vehicle/new')}
          />
        </View>

        {/* Edit name panel, toggled */}
        {editing ? (
          <View className="px-6 pt-4">
            <Card className="gap-3">
              <Text variant="label">Display name</Text>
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
            </Card>
          </View>
        ) : null}

        {/* Vehicles */}
        <View className="px-6 pt-6">
          <View className="flex-row items-center justify-between pb-2">
            <Text variant="label">Your vehicles</Text>
            <Pressable onPress={() => router.push('/vehicle/new')}>
              <Text style={{ color: ACCENT }} className="font-semibold">+ Add</Text>
            </Pressable>
          </View>
          {!vehicles || vehicles.length === 0 ? (
            <Text variant="muted">No vehicles saved.</Text>
          ) : (
            <View className="gap-2">
              {vehicles.map((v) => (
                <Link
                  key={v.id}
                  href={{ pathname: '/vehicle/[id]', params: { id: v.id } }}
                  asChild
                >
                  <Pressable>
                    <Card className="flex-row items-center gap-3">
                      <View
                        style={{ backgroundColor: ACCENT }}
                        className="h-10 w-10 rounded-full items-center justify-center"
                      >
                        <Ionicons name="car-outline" size={20} color="#0a0a0a" />
                      </View>
                      <View className="flex-1">
                        <Text variant="body">
                          {v.nickname ?? (`${v.year ?? ''} ${v.make ?? ''} ${v.model ?? ''}`.trim() || 'Vehicle')}
                        </Text>
                        <Text variant="muted">{Number(v.mpg).toFixed(0)} mpg</Text>
                      </View>
                    </Card>
                  </Pressable>
                </Link>
              ))}
            </View>
          )}
        </View>

        {/* Recent rides / activity */}
        <View className="px-6 pt-6">
          <Text variant="label" className="pb-2">Recent rides</Text>
          {recentActivity.length === 0 ? (
            <Text variant="muted">No rides yet.</Text>
          ) : (
            <View className="gap-2">
              {recentActivity.map((r) => (
                <Link
                  key={r.id}
                  href={{ pathname: '/ride/[id]', params: { id: r.id } }}
                  asChild
                >
                  <Pressable>
                    <Card className="flex-row items-center gap-3">
                      <View
                        style={{ backgroundColor: r.amDriver ? '#9B9E39' : '#3B5970' }}
                        className="h-10 w-10 rounded-full items-center justify-center"
                      >
                        <Ionicons
                          name={r.amDriver ? 'car-sport-outline' : 'person-outline'}
                          size={18}
                          color="#ffffff"
                        />
                      </View>
                      <View className="flex-1">
                        <Text variant="body">
                          {r.origin ? `${r.origin} → ` : ''}
                          {r.dest}
                        </Text>
                        <Text variant="muted" className="text-xs">{formatDate(r.date)}</Text>
                      </View>
                      <Text
                        style={{ color: r.amDriver ? '#2E8B57' : '#EF0802', fontSize: 16, fontWeight: '700' }}
                      >
                        {r.amDriver ? '+' : '-'} ${r.amount}
                      </Text>
                    </Card>
                  </Pressable>
                </Link>
              ))}
            </View>
          )}
        </View>

        {/* Sign out */}
        <View className="px-6 pt-8">
          <Button label="Sign out" variant="secondary" onPress={signOut} />
        </View>
      </ScrollView>
    </View>
  );
}
