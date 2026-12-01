import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { api, inr } from '../services/api';
import { Button, Card, Loading, Screen, Steps, toast } from '../components/ui';

const CARS = [
  { id: 'hatchback', name: 'Hatchback', emoji: '🚗', eg: 'Swift, i20, Polo' },
  { id: 'sedan', name: 'Sedan', emoji: '🚘', eg: 'City, Verna, Ciaz' },
  { id: 'suv', name: 'SUV', emoji: '🚙', eg: 'Creta, XUV700, Fortuner' },
];
const SERVICES = {
  normal: { name: 'Normal Wash', time: '~45 min', points: ['Exterior foam wash', 'Tyre & rim clean', 'Interior vacuum', 'Dashboard wipe'] },
  deep: { name: 'Deep Wash', time: '~90 min', points: ['Everything in Normal', 'Interior shampoo', 'Wax polish', 'Engine bay dressing'] },
};

export default function VehiclePricingScreen({ navigation, route }) {
  const [car, setCar] = useState('hatchback');
  const [service, setService] = useState('normal');
  const [pricing, setPricing] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/get-pricing');
        setPricing(Object.fromEntries(data.pricing.map((p) => [`${p.car_type}:${p.service_type}`, p.price])));
      } catch (e) {
        toast.error(e.message);
      }
    })();
  }, []);

  if (!pricing) return <Loading />;
  const price = pricing[`${car}:${service}`];

  return (
    <Screen>
      <Steps step={1} />
      <ScrollView contentContainerClassName="p-5 pb-8">
        <Text className="mb-3 text-lg font-bold text-ink">Vehicle type</Text>
        <View className="flex-row gap-3">
          {CARS.map((c) => (
            <Card key={c.id} selected={car === c.id} onPress={() => setCar(c.id)} className="flex-1 items-center px-2">
              <Text className="text-3xl">{c.emoji}</Text>
              <Text className="mt-1 font-bold text-ink">{c.name}</Text>
              <Text className="text-center text-[11px] text-slate-500" numberOfLines={1}>{c.eg}</Text>
            </Card>
          ))}
        </View>

        <Text className="mb-3 mt-7 text-lg font-bold text-ink">Wash package</Text>
        <View className="gap-3">
          {Object.entries(SERVICES).map(([id, s]) => (
            <Card key={id} selected={service === id} onPress={() => setService(id)}>
              <View className="flex-row items-start justify-between">
                <View>
                  <Text className="text-lg font-bold text-ink">{s.name}</Text>
                  <Text className="text-sm text-slate-500">{s.time}</Text>
                </View>
                <Text className="text-2xl font-extrabold text-brand-700">{inr(pricing[`${car}:${id}`])}</Text>
              </View>
              <View className="mt-3 flex-row flex-wrap gap-2">
                {s.points.map((p) => (
                  <View key={p} className="rounded-full bg-slate-100 px-3 py-1"><Text className="text-xs text-slate-700">✓ {p}</Text></View>
                ))}
              </View>
            </Card>
          ))}
        </View>
      </ScrollView>
      <View className="flex-row items-center border-t border-slate-200 bg-white p-5">
        <View className="flex-1">
          <Text className="text-sm text-slate-500">Total</Text>
          <Text className="text-2xl font-extrabold text-ink">{inr(price)}</Text>
        </View>
        <Button title="Pick a slot" className="flex-1" onPress={() =>
          navigation.navigate('SlotPicker', { ...route.params, car_type: car, service_type: service, price })} />
      </View>
    </Screen>
  );
}
