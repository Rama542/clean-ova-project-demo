import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } from '@react-native-google-signin/google-signin';
import { useAuth } from '../context/AuthContext';
import { Button, toast } from '../components/ui';

export default function StaffLoginScreen() {
  const { signInWithIdToken, signInDemo } = useAuth();
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const demo = async () => {
    setDemoLoading(true);
    try { await signInDemo(); } catch (e) { toast.error(e.message); } finally { setDemoLoading(false); }
  };

  const signIn = async () => {
    setLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const res = await GoogleSignin.signIn();
      if (!isSuccessResponse(res)) return;
      const staff = await signInWithIdToken(res.data.idToken);
      toast.success(`Have a great shift, ${staff.name.split(' ')[0]}!`, 'Signed in');
    } catch (e) {
      if (isErrorWithCode(e) && e.code === statusCodes.IN_PROGRESS) return;
      GoogleSignin.signOut().catch(() => {}); // let them pick another account next time
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-ink">
      <View className="flex-1 justify-center px-7">
        <View className="h-16 w-16 items-center justify-center rounded-3xl bg-brand-600"><Text className="text-3xl">🧽</Text></View>
        <Text className="mt-6 text-4xl font-extrabold text-white">Cleanova Partner</Text>
        <Text className="mt-2 text-lg text-slate-300">Your jobs, navigation and inspections in one place.</Text>
      </View>
      <View className="rounded-t-3xl bg-white px-6 pb-6 pt-7">
        <Text className="text-xl font-bold text-ink">Partner sign-in</Text>
        <Text className="mb-5 mt-1 text-slate-500">Use the Google account your manager registered.</Text>
        <Button variant="outline" title={loading ? 'Signing in…' : 'Continue with Google'} loading={loading} onPress={signIn}
          icon={<Image source={{ uri: 'https://developers.google.com/identity/images/g-logo.png' }} className="h-5 w-5" />} />
        {process.env.EXPO_PUBLIC_DEMO_LOGIN === 'true' && (
          <Button variant="dark" className="mt-3" title="Demo login (testing)" loading={demoLoading} onPress={demo} />
        )}
      </View>
    </SafeAreaView>
  );
}
