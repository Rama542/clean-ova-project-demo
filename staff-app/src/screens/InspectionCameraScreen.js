import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import NetInfo from '@react-native-community/netinfo';
import { api } from '../services/api';
import { Button, Screen, toast } from '../components/ui';

const ANGLES = ['Front', 'Rear', 'Left side', 'Right side'];

async function compress(uri) {
  const ref = await ImageManipulator.manipulate(uri).resize({ width: 1280 }).renderAsync();
  const out = await ref.saveAsync({ compress: 0.7, format: SaveFormat.JPEG });
  return out.uri;
}

export default function InspectionCameraScreen({ navigation, route }) {
  const { job, phase } = route.params;
  const [photos, setPhotos] = useState([null, null, null, null]);
  const [uploading, setUploading] = useState(false);
  const [failed, setFailed] = useState(false); // shows "Retry Upload"
  const [online, setOnline] = useState(true);

  useEffect(() => NetInfo.addEventListener((s) => setOnline(!!s.isConnected && s.isInternetReachable !== false)), []);

  const capture = async (i) => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return toast.error('Camera permission is needed for inspection photos.');
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (res.canceled) return;
    try {
      const uri = await compress(res.assets[0].uri);
      setPhotos((p) => p.map((x, idx) => (idx === i ? uri : x)));
      setFailed(false);
    } catch (e) {
      toast.error(`Could not process photo: ${e.message}`);
    }
  };

  const upload = async () => {
    if (!online) { setFailed(true); return toast.error('You are offline. Photos are kept on this phone — retry when you have signal.'); }
    setUploading(true);
    try {
      const form = new FormData();
      form.append('booking_id', String(job.id));
      form.append('phase', phase);
      photos.forEach((uri, i) => form.append('photos', { uri, name: `${phase}-${i + 1}.jpg`, type: 'image/jpeg' }));
      await api.post('/upload-photos', form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 });
      toast.success(`${phase === 'before' ? 'Before' : 'After'} photos uploaded`, 'Saved');
      navigation.goBack();
    } catch (e) {
      setFailed(true);
      toast.error(e.message);
    } finally {
      setUploading(false);
    }
  };

  const ready = photos.every(Boolean);

  return (
    <Screen>
      {!online && (
        <View className="bg-amber-500 px-5 py-2"><Text className="text-center font-semibold text-white">Offline — photos are saved, upload when back online</Text></View>
      )}
      <ScrollView contentContainerClassName="p-5">
        <Text className="mb-4 text-slate-600">
          Take 4 clear {phase} photos of #{job.booking_code}. Capture any existing scratches or dents {phase === 'before' ? 'before washing' : 'after the wash'}.
        </Text>
        <View className="flex-row flex-wrap justify-between gap-y-4">
          {ANGLES.map((angle, i) => (
            <Pressable key={angle} onPress={() => capture(i)} disabled={uploading} className="w-[48%]">
              <View className={`aspect-square items-center justify-center overflow-hidden rounded-2xl border-2 ${photos[i] ? 'border-emerald-500' : 'border-dashed border-slate-300 bg-white'}`}>
                {photos[i] ? <Image source={{ uri: photos[i] }} className="h-full w-full" /> : <><Text className="text-4xl">📷</Text><Text className="mt-1 text-xs text-slate-400">Tap to capture</Text></>}
              </View>
              <Text className="mt-1.5 text-center font-semibold text-ink">{photos[i] ? '✓ ' : ''}{angle}{photos[i] ? ' · retake' : ''}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <View className="gap-3 border-t border-slate-200 bg-white p-5">
        {failed ? (
          <>
            <Text className="text-center text-sm font-semibold text-red-600">Upload failed — your photos are still here.</Text>
            <Button title="Retry Upload" variant="dark" onPress={upload} loading={uploading} />
          </>
        ) : (
          <Button title={ready ? 'Upload 4 photos' : `${photos.filter(Boolean).length}/4 photos taken`} onPress={upload} loading={uploading} disabled={!ready} />
        )}
      </View>
    </Screen>
  );
}
