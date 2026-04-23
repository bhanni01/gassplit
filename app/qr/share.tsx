import { Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Screen, Text, Button, Card, Header } from '@/components/ui';
import { useProfile } from '@/hooks/useProfile';

export default function MyQR() {
  const { data: profile } = useProfile();
  const code = profile?.friend_code;
  const payload = code ? `gassplit://add-friend/${code}` : '';

  async function handleShare() {
    if (!code) return;
    await Share.share({
      message: `Add me on GasSplit — my code is ${code}`,
    });
  }

  return (
    <Screen scroll header={<Header variant="close" />}>
      <View className="gap-6 items-center">
        <View className="gap-1 items-center">
          <Text variant="display">Your QR code</Text>
          <Text variant="muted">Friends scan this to add you instantly.</Text>
        </View>

        <Card className="items-center p-6 gap-3">
          {code ? (
            <View style={{ backgroundColor: '#ffffff', padding: 12, borderRadius: 12 }}>
              <QRCode value={payload} size={240} color="#0a0a0a" backgroundColor="#ffffff" />
            </View>
          ) : (
            <Text variant="muted">Loading…</Text>
          )}
          <View className="items-center pt-2">
            <Text variant="label">Friend code</Text>
            <Text variant="display">{code ?? '—'}</Text>
            <Text variant="muted">{profile?.display_name ?? ''}</Text>
          </View>
        </Card>

        <Button label="Share my code" variant="secondary" onPress={handleShare} />
      </View>
    </Screen>
  );
}
