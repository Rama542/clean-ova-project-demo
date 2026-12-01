import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Button, toast } from '../components/ui';

export default function PincodeScreen({ navigation }) {
  const { user, signOut } = useAuth();
  const [pincode, setPincode] = useState('');
  const [loading, setLoading] = useState(false);
  const [notServed, setNotServed] = useState(false);

  const check = async () => {
    setLoading(true);
    setNotServed(false);
    try {
      const { data } = await api.post('/check-pincode', { pincode });
      if (!data.serviceable) return setNotServed(true);
      toast.success(`We serve ${data.area_name}!`, 'Great news');
      navigation.navigate('VehiclePricing', { pincode: data.pincode, area: data.area_name });
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-slate-50">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-between p-5">
        <View>
          <View className="flex-row items-center justify-between">
            <Text className="text-base text-slate-500">Hi {user?.name?.split(' ')[0] || 'there'} 👋</Text>
            <View className="flex-row gap-4">
              <Pressable onPress={() => navigation.navigate('MyBookings')} hitSlop={10}><Text className="font-semibold text-brand-700">My bookings</Text></Pressable>
              <Pressable onPress={signOut} hitSlop={10}><Text className="font-semibold text-slate-500">Sign out</Text></Pressable>
            </View>
          </View>
          <Text className="mt-8 text-3xl font-extrabold text-ink">Where's your car parked?</Text>
          <Text className="mt-2 text-base text-slate-500">Enter your pincode to check if we serve your area.</Text>
          <TextInput value={pincode} onChangeText={(t) => { setPincode(t.replace(/\D/g, '').slice(0, 6)); setNotServed(false); }}
            placeholder="560067" keyboardType="number-pad" maxLength={6} autoFocus onSubmitEditing={check}
            className="mt-8 h-16 rounded-2xl border border-slate-300 bg-white px-5 text-2xl font-bold tracking-[8px] text-ink" />
          {notServed && (
            <View className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4">
              <Text className="font-bold text-amber-900">We're not in {pincode} yet</Text>
              <Text className="mt-1 text-amber-800">We're expanding fast across Bengaluru. Try a nearby pincode like 560067 (Kadugodi).</Text>
            </View>
          )}
        </View>
        <Button title="Check availability" onPress={check} loading={loading} disabled={pincode.length !== 6} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
