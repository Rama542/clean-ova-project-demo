import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Button, Screen, toast } from '../components/ui';

export default function CompleteProfileScreen() {
  const { user, setUser, signOut } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const valid = /^[6-9]\d{9}$/.test(phone) && name.trim().length > 1;

  const save = async () => {
    setLoading(true);
    try {
      const { data } = await api.patch('/auth/profile', { name: name.trim(), phone });
      setUser(data.user);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-between p-5">
        <View>
          <Text className="text-base text-slate-500">Signed in as {user?.email}</Text>
          <Text className="mt-6 mb-2 font-semibold text-ink">Your name</Text>
          <TextInput value={name} onChangeText={setName} placeholder="Full name" autoComplete="name"
            className="h-14 rounded-2xl border border-slate-300 bg-white px-4 text-base text-ink" />
          <Text className="mt-5 mb-2 font-semibold text-ink">Mobile number</Text>
          <View className="h-14 flex-row items-center rounded-2xl border border-slate-300 bg-white px-4">
            <Text className="mr-2 text-base font-semibold text-slate-500">+91</Text>
            <TextInput value={phone} onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))} placeholder="98765 43210"
              keyboardType="phone-pad" autoComplete="tel" maxLength={10} className="flex-1 text-base text-ink" />
          </View>
          <Text className="mt-2 text-sm text-slate-500">Our wash partner calls this number when they arrive.</Text>
        </View>
        <View className="gap-3">
          <Button title="Continue" onPress={save} loading={loading} disabled={!valid} />
          <Button title="Use a different account" variant="outline" onPress={signOut} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
