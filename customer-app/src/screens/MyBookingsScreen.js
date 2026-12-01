import { useCallback, useState } from 'react';
import { FlatList, Image, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api, cap, inr } from '../services/api';
import { Card, Loading, Screen, toast } from '../components/ui';

const STATUS = {
  pending: ['Finding a partner', 'bg-amber-100 text-amber-800'],
  assigned: ['Partner assigned', 'bg-sky-100 text-sky-800'],
  in_progress: ['Washing now', 'bg-violet-100 text-violet-800'],
  completed: ['Completed', 'bg-emerald-100 text-emerald-800'],
  cancelled: ['Cancelled', 'bg-slate-200 text-slate-600'],
};

function Photos({ title, urls }) {
  if (!urls?.length) return null;
  return (
    <View className="mt-3">
      <Text className="mb-1.5 text-xs font-semibold uppercase text-slate-500">{title}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
        {urls.map((u) => <Image key={u} source={{ uri: u }} className="h-20 w-20 rounded-xl bg-slate-100" />)}
      </ScrollView>
    </View>
  );
}

function BookingCard({ b }) {
  const [text, cls] = STATUS[b.job_status] || [b.job_status, ''];
  const showOtp = ['pending', 'assigned'].includes(b.job_status);
  return (
    <Card className="mb-3">
      <View className="flex-row items-start justify-between">
        <View>
          <Text className="text-base font-bold text-ink">{cap(b.car_type)} · {cap(b.service_type)} wash</Text>
          <Text className="text-sm text-slate-500">#{b.booking_code} · {b.booking_date} at {b.time_slot}</Text>
        </View>
        <Text className={`overflow-hidden rounded-full px-2.5 py-1 text-xs font-bold ${cls}`}>{text}</Text>
      </View>
      {b.staff_name && <Text className="mt-2 text-sm text-slate-700">Partner: <Text className="font-semibold">{b.staff_name}</Text> · {b.staff_phone}</Text>}
      {showOtp && (
        <View className="mt-3 flex-row items-center justify-between rounded-xl bg-ink px-4 py-3">
          <Text className="text-sm text-slate-300">Start OTP</Text>
          <Text className="text-2xl font-extrabold tracking-[8px] text-white">{b.start_otp}</Text>
        </View>
      )}
      <Photos title="Before" urls={b.before_photos} />
      <Photos title="After" urls={b.after_photos} />
      {b.staff_remarks && <Text className="mt-2 text-sm italic text-slate-600">“{b.staff_remarks}”</Text>}
      <Text className="mt-3 text-right font-bold text-ink">{inr(b.total_amount)}</Text>
    </Card>
  );
}

export default function MyBookingsScreen() {
  const [bookings, setBookings] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/my-bookings');
      setBookings(data.bookings);
    } catch (e) {
      toast.error(e.message);
      setBookings((b) => b || []);
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!bookings) return <Loading />;
  return (
    <Screen>
      <FlatList data={bookings} keyExtractor={(b) => String(b.id)} contentContainerClassName="p-5"
        renderItem={({ item }) => <BookingCard b={item} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
        ListEmptyComponent={<View className="mt-20 items-center"><Text className="text-5xl">🧽</Text>
          <Text className="mt-3 text-lg font-bold text-ink">No bookings yet</Text><Text className="text-slate-500">Your washes will show up here.</Text></View>} />
    </Screen>
  );
}
