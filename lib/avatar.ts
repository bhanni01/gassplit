import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import { decode } from 'base64-arraybuffer';
import { supabase } from './supabase';

// Pick a photo from the library, resize to 512x512 JPEG (converts HEIC from
// iPhone), upload to the 'avatars' bucket under `{userId}/avatar.jpg`, and
// return a cache-busted public URL.
export async function pickAndUploadAvatar(userId: string): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('photo library permission denied');

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (result.canceled || !result.assets[0]) return null;

  const asset = result.assets[0];

  // Resize + force JPEG so HEIC uploads never hit the server.
  const manipulated = await ImageManipulator.manipulateAsync(
    asset.uri,
    [{ resize: { width: 512, height: 512 } }],
    { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG },
  );

  const base64 = await FileSystem.readAsStringAsync(manipulated.uri, {
    encoding: 'base64',
  });
  const bytes = decode(base64);

  const path = `${userId}/avatar.jpg`;
  const { error } = await supabase.storage.from('avatars').upload(path, bytes, {
    contentType: 'image/jpeg',
    upsert: true,
  });
  if (error) {
    console.warn('[avatar] supabase upload failed', error);
    throw new Error(error.message || 'upload failed');
  }

  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  // Append a cache buster so clients re-fetch after re-uploads.
  return `${data.publicUrl}?v=${Date.now()}`;
}
