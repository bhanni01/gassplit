import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, Button, Header } from '@/components/ui';
import { useSendFriendRequest } from '@/hooks/useFriends';

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) {
    const m = (e as { message: unknown }).message;
    if (typeof m === 'string' && m.length > 0) return m;
  }
  return 'Unknown error';
}

function parseCode(data: string): string | null {
  // Supported forms: raw 6-char code, or gassplit://add-friend/CODE
  const trimmed = data.trim();
  if (/^[A-Z0-9]{6}$/i.test(trimmed)) return trimmed.toUpperCase();
  const match = trimmed.match(/add-friend\/([A-Z0-9]{6})/i);
  return match ? match[1].toUpperCase() : null;
}

export default function ScanQR() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const send = useSendFriendRequest();

  async function handleScan(data: string) {
    if (scanned) return;
    const code = parseCode(data);
    if (!code) {
      setScanned(true);
      Alert.alert('Not a GasSplit code', "This QR doesn't look like a friend code.", [
        { text: 'OK', onPress: () => setScanned(false) },
      ]);
      return;
    }
    setScanned(true);
    try {
      const result = await send.mutateAsync(code);
      Alert.alert(
        result === null ? 'Friend added' : 'Request sent',
        result === null
          ? 'They had already requested you — now you are friends.'
          : 'They will see your request next time they open GasSplit.',
        [{ text: 'Done', onPress: () => router.back() }],
      );
    } catch (e) {
      Alert.alert('Could not send request', errMsg(e), [
        { text: 'Try again', onPress: () => setScanned(false) },
        { text: 'Cancel', style: 'cancel', onPress: () => router.back() },
      ]);
    }
  }

  if (!permission) {
    return null; // loading permission state
  }

  if (!permission.granted) {
    return (
      <SafeAreaView className="flex-1 bg-paper dark:bg-ink" edges={['top', 'left', 'right', 'bottom']}>
        <Header variant="close" />
        <View className="flex-1 justify-center px-6 gap-6">
          <View className="gap-2">
            <Text variant="display">Camera access</Text>
            <Text variant="muted">
              Allow camera access to scan a friend's QR code and add them instantly.
            </Text>
          </View>
          <Button label="Grant access" onPress={() => requestPermission()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-ink" edges={['top', 'left', 'right', 'bottom']}>
      <View className="absolute top-0 left-0 right-0 z-10">
        <SafeAreaView edges={['top']}>
          <Header variant="close" />
        </SafeAreaView>
      </View>

      <CameraView
        style={{ flex: 1 }}
        facing="back"
        onBarcodeScanned={scanned ? undefined : ({ data }) => handleScan(data)}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      >
        <View className="flex-1 justify-end p-8">
          <View style={{ backgroundColor: 'rgba(10,10,10,0.75)' }} className="rounded-2xl p-4 gap-1 items-center">
            <Text className="text-paper font-semibold">Scan a friend's QR</Text>
            <Text className="text-paper/70 text-sm">Point at their code and hold steady.</Text>
          </View>
          {send.isPending ? (
            <View className="pt-3">
              <Text className="text-paper text-center">Sending request…</Text>
            </View>
          ) : null}
          <Pressable className="pt-3" onPress={() => setScanned(false)}>
            {scanned ? <Text className="text-paper/80 text-center">Tap to scan again</Text> : null}
          </Pressable>
        </View>
      </CameraView>
    </SafeAreaView>
  );
}
