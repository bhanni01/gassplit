import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text, Input, Button, Card, Avatar } from '@/components/ui';
import { useProfile, useUpdateProfile } from '@/hooks/useProfile';
import { useVehicles } from '@/hooks/useVehicles';
import { useRides, useMyParticipations } from '@/hooks/useRides';
import { useSession } from '@/stores/session';
import { pickAndUploadAvatar } from '@/lib/avatar';

// Palette (from colorscheme.png)
const SKY = '#60B0F0';
const OLIVE = '#9B9E39';
const SLATE = '#3B5970';
const RED = '#EF0802';
const YELLOW = '#E8F000';
const BROWN = '#703A38';
const ACCENT = SKY;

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
  color,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} className="flex-1">
      <View
        style={{ borderColor: '#d9d6d0' }}
        className="h-20 rounded-2xl border items-center justify-center gap-1"
      >
        <Ionicons name={icon} size={22} color={color} />
        <Text style={{ color }} className="text-sm font-semibold">
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function StatPill({
  value,
  label,
  color,
}: {
  value: string;
  label: string;
  color: string;
}) {
  return (
    <View
      style={{ borderColor: '#d9d6d0' }}
      className="flex-1 h-16 rounded-2xl border items-center justify-center"
    >
      <Text style={{ color, fontSize: 20, fontWeight: '700' }}>{value}</Text>
      <Text variant="muted" className="text-[10px] uppercase tracking-wider">
        {label}
      </Text>
    </View>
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
  const [username, setUsername] = useState('');
  const [editing, setEditing] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) {
      setName(profile?.display_name ?? '');
      setUsername(profile?.friend_code ?? '');
    }
  }, [profile?.display_name, profile?.friend_code, editing]);

  async function handleSaveProfile() {
    setSaveError(null);
    const trimmedUser = username.trim().replace(/^@/, '');
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(trimmedUser)) {
      setSaveError('Username must be 3–20 letters, numbers, or underscore');
      return;
    }
    const patch: { display_name: string | null; friend_code?: string } = {
      display_name: name.trim() || null,
    };
    if (trimmedUser && trimmedUser !== profile?.friend_code) {
      patch.friend_code = trimmedUser;
    }
    try {
      await updateProfile.mutateAsync(patch);
      setEditing(false);
    } catch (e: unknown) {
      let msg = 'Could not save';
      if (e instanceof Error) msg = e.message;
      else if (e && typeof e === 'object' && 'message' in e && typeof (e as { message: unknown }).message === 'string') {
        msg = (e as { message: string }).message;
      }
      // Supabase unique-violation surfaces as "duplicate key value violates unique constraint"
      if (/duplicate|unique/i.test(msg)) msg = 'That username is already taken';
      setSaveError(msg);
    }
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

  const stats = useMemo(() => {
    const all = rides ?? [];
    const driven = all.filter((r) => r.driver_id === userId).length;
    const ridden = all.length - driven;
    const owed = Object.values(myShares ?? {}).reduce((sum, n) => sum + Math.ceil(Number(n)), 0);
    return { driven, ridden, owed };
  }, [rides, myShares, userId]);

  const paperBg = scheme === 'dark' ? '#0a0a0a' : '#EEEBE6';
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: paperBg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 40, paddingTop: insets.top + 20 }}
      >
        {/* Avatar with QR badge — tap avatar to change photo, tap QR to share */}
        <View style={{ alignItems: 'center' }}>
          <View style={{ position: 'relative' }}>
            <Pressable
              onPress={handleChangePhoto}
              disabled={uploadingPhoto}
              style={{
                backgroundColor: paperBg,
                padding: 4,
                borderRadius: 100,
              }}
              accessibilityLabel="Change profile photo"
            >
              <Avatar
                url={profile?.avatar_url}
                name={profile?.display_name}
                seed={profile?.id}
                size={96}
              />
            </Pressable>
            <Pressable
              onPress={() => router.push('/qr/share')}
              hitSlop={6}
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: paperBg,
                padding: 3,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              accessibilityLabel="Show my QR code"
            >
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: ACCENT,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="qr-code-outline" size={16} color="#0a0a0a" />
              </View>
            </Pressable>
          </View>
          {uploadingPhoto ? <Text variant="muted" className="text-xs pt-2">Uploading…</Text> : null}
        </View>

        {/* Name + handle, plain */}
        <View className="px-6 pt-4 items-center">
          <Text variant="title">{profile?.display_name ?? 'Your name'}</Text>
          <Text variant="muted">@{profile?.friend_code ?? '—'}</Text>
        </View>

        {/* Stats strip */}
        <View className="px-6 pt-3 flex-row gap-2">
          <StatPill value={String(stats.driven)} label="Driven" color={OLIVE} />
          <StatPill value={String(stats.ridden)} label="Ridden" color={SLATE} />
          <StatPill value={`$${stats.owed}`} label="Owed" color={RED} />
        </View>

        {/* Quick actions */}
        <View className="px-6 pt-3 flex-row gap-2">
          <QuickAction
            icon="create-outline"
            label="Edit"
            color={SKY}
            onPress={() => setEditing(true)}
          />
          <QuickAction
            icon="people-outline"
            label="Friends"
            color={BROWN}
            onPress={() => router.push('/(tabs)/friends')}
          />
          <QuickAction
            icon="add"
            label="Vehicle"
            color={OLIVE}
            onPress={() => router.push('/vehicle/new')}
          />
        </View>

        {/* Edit panel, toggled */}
        {editing ? (
          <View className="px-6 pt-4">
            <Card className="gap-3">
              <Text variant="label">Display name</Text>
              <Input value={name} onChangeText={setName} placeholder="Your name" />
              <Text variant="label">Username</Text>
              <Input
                value={username}
                onChangeText={setUsername}
                placeholder="username"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={20}
              />
              <Text variant="muted" className="text-xs">
                3–20 letters, numbers, or underscore. Friends add you by this.
              </Text>
              {saveError ? (
                <Text variant="muted" className="text-red-500">{saveError}</Text>
              ) : null}
              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Button label="Save" onPress={handleSaveProfile} loading={updateProfile.isPending} />
                </View>
                <View className="flex-1">
                  <Button
                    label="Cancel"
                    variant="secondary"
                    onPress={() => {
                      setName(profile?.display_name ?? '');
                      setUsername(profile?.friend_code ?? '');
                      setSaveError(null);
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
            <View className="flex-row items-center gap-2">
              <Ionicons name="car-outline" size={16} color={OLIVE} />
              <Text variant="label">Your vehicles</Text>
            </View>
            <Pressable onPress={() => router.push('/vehicle/new')}>
              <Text style={{ color: OLIVE }} className="font-semibold">+ Add</Text>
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
                        style={{ backgroundColor: OLIVE }}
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
          <View className="flex-row items-center gap-2 pb-2">
            <Ionicons name="receipt-outline" size={16} color={SLATE} />
            <Text variant="label">Recent rides</Text>
          </View>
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
                        style={{ backgroundColor: r.amDriver ? OLIVE : SLATE }}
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
                        style={{ color: r.amDriver ? OLIVE : RED, fontSize: 16, fontWeight: '700' }}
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
