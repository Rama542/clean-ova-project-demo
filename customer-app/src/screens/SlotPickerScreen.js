import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { api } from '../services/api';
import { Button, Screen, Steps, toast } from '../components/ui';

const DAYS = 7;
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const to12h = (t) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };

export default function SlotPickerScreen({ navigation, route }) {
  const dates = useMemo(() => Array.from({ length: DAYS }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), []);
  const [date, setDate] = useState(ymd(dates[0]));
  const [slots, setSlots] = useState([]);
  const [slot, setSlot] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.post('/check-slot-availability', { date });
      setSlots(data.slots);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { setSlot(null); load(); }, [load]);
  const open = slots.filter((s) => s.available).length;

  return (
    <Screen>
      <Steps step={2} />
      <View className="pt-4">
        <FlatList horizontal data={dates} keyExtractor={ymd} showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-2 px-5"
          renderItem={({ item, index }) => {
            const active = ymd(item) === date;
            return (
              <Pressable onPress={() => setDate(ymd(item))}
                className={`w-16 items-center rounded-2xl border-2 py-3 ${active ? 'border-brand-600 bg-brand-600' : 'border-slate-200 bg-white'}`}>
                <Text className={`text-xs font-semibold ${active ? 'text-brand-100' : 'text-slate-500'}`}>
                  {index === 0 ? 'Today' : item.toLocaleDateString('en-IN', { weekday: 'short' })}</Text>
                <Text className={`text-xl font-extrabold ${active ? 'text-white' : 'text-ink'}`}>{item.getDate()}</Text>
                <Text className={`text-xs ${active ? 'text-brand-100' : 'text-slate-500'}`}>{item.toLocaleDateString('en-IN', { month: 'short' })}</Text>
              </Pressable>
            );
          }} />
      </View>

      <ScrollView className="flex-1" contentContainerClassName="p-5"
        refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}>
        <View className="mb-3 flex-row items-center justify-between">
          <Text className="text-lg font-bold text-ink">Available slots</Text>
          {!loading && <Text className="text-sm text-slate-500">{open} open</Text>}
        </View>
        {loading ? <ActivityIndicator className="mt-10" color="#0891b2" size="large" /> : open === 0 ? (
          <View className="mt-6 items-center rounded-2xl bg-white p-6">
            <Text className="text-4xl">📅</Text>
            <Text className="mt-2 font-bold text-ink">Fully booked</Text>
            <Text className="mt-1 text-center text-slate-500">Try another day — slots open up as we add partners.</Text>
          </View>
        ) : (
          <View className="flex-row flex-wrap gap-2.5">
            {slots.map((s) => {
              const active = slot === s.time;
              return (
                <Pressable key={s.time} disabled={!s.available} onPress={() => setSlot(s.time)}
                  className={`w-[31%] items-center rounded-xl border-2 py-3 ${!s.available ? 'border-slate-100 bg-slate-100'
                    : active ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white'}`}>
                  <Text className={`font-bold ${!s.available ? 'text-slate-400 line-through' : active ? 'text-brand-700' : 'text-ink'}`}>{to12h(s.time)}</Text>
                  {s.available && s.remaining === 1 && <Text className="text-[10px] font-semibold text-amber-600">Last spot</Text>}
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View className="border-t border-slate-200 bg-white p-5">
        <Button title={slot ? `Continue · ${to12h(slot)}` : 'Select a time slot'} disabled={!slot}
          onPress={() => navigation.navigate('Checkout', { ...route.params, booking_date: date, time_slot: slot })} />
      </View>
    </Screen>
  );
}
