import { decode as decodeBase64 } from 'base64-arraybuffer';
// Legacy import: the new expo-file-system API in SDK 54 doesn't expose readAsStringAsync
// at the root; that helper lives under /legacy.
import * as FileSystem from 'expo-file-system/legacy';
import { supabase } from './supabase';

const BUCKET = 'profile-photos';

// Uploads a local file URI (from expo-image-picker) to Supabase Storage.
// Returns the public URL. Path: {userID}/{timestamp}-{random}.jpg
export async function uploadPhoto(localURI: string, userID: string): Promise<string> {
  const base64 = await FileSystem.readAsStringAsync(localURI, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const arrayBuffer = decodeBase64(base64);

  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const path = `${userID}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, arrayBuffer, { contentType: 'image/jpeg', upsert: false });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

// Uploads multiple photos sequentially. Returns array of public URLs in input order.
// Local URIs (file://) are uploaded; existing https:// URLs are left as-is (already uploaded).
export async function uploadPhotos(uris: string[], userID: string): Promise<string[]> {
  const out: string[] = [];
  for (const uri of uris) {
    if (uri.startsWith('http://') || uri.startsWith('https://')) {
      out.push(uri);
    } else {
      out.push(await uploadPhoto(uri, userID));
    }
  }
  return out;
}
