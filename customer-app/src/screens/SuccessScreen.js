import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { cap, inr } from '../services/api';
import { Button } from '../components/ui';

export default function SuccessScreen({ navigation, route }) {
  const { booking } = route.params;
  const scale = useSharedValue(0);
  useEffect(() => { scale.value = withSequence(withSpring(1.15), withSpring(1)); }, [scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="flex-1 items-center justify-center px-6">
        <Animated.View style={pop} className="h-24 w-24 items-center justify-center rounded-full bg-emerald-500">
          <Text className="text-5xl text-white">✓</Text>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(250)} className="items-center">
          <Text className="mt-6 text-3xl font-extrabold text-ink">Booking confirmed!</Text>
          <Text className="mt-1 text-base text-slate-500">#{booking.booking_code} · {inr(booking.total_amount)} paid</Text>
          <Text className="mt-1 text-base text-slate-500">
            {cap(booking.car_type)} {booking.service_type} wash · {booking.booking_date} at {booking.time_slot}
          </Text>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(500)} className="mt-8 w-full rounded-3xl bg-ink p-6">
          <Text className="text-center text-sm font-semibold uppercase tracking-widest text-brand-500">Your start OTP</Text>
          <View className="mt-4 flex-row justify-center gap-3">
            {String(booking.start_otp).split('').map((d, i) => (
              <View key={i} className="h-16 w-14 items-center justify-center rounded-2xl bg-white/10">
                <Text className="text-3xl font-extrabold text-white">{d}</Text>
              </View>
            ))}
          </View>
          <Text className="mt-4 text-center text-sm text-slate-300">
            Share this only with your Cleanova partner when they arrive. They can't start without it.
          </Text>
        </Animated.View>
      </View>
      <View className="gap-3 p-5">
        <Button title="View my bookings" onPress={() => navigation.navigate('MyBookings')} />
        <Button title="Book another wash" variant="outline" onPress={() => navigation.popToTop()} />
      </View>
    </SafeAreaView>
  );
}
