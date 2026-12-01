import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import RazorpayCheckout from 'react-native-razorpay';
import { useAuth } from '../context/AuthContext';
import { api, cap, inr } from '../services/api';
import { Button, Card, Screen, Steps, toast } from '../components/ui';

function Row({ label, value, bold }) {
  return (
    <View className="flex-row justify-between py-1.5">
      <Text className={bold ? 'text-base font-bold text-ink' : 'text-slate-500'}>{label}</Text>
      <Text className={bold ? 'text-base font-extrabold text-ink' : 'font-semibold text-ink'}>{value}</Text>
    </View>
  );
}

export default function CheckoutScreen({ navigation, route }) {
  const p = route.params;
  const { user } = useAuth();
  const [address, setAddress] = useState('');
  const [stage, setStage] = useState(''); // '', 'order', 'paying', 'verifying'

  const pay = async () => {
    let order;
    try {
      setStage('order');
      ({ data: order } = await api.post('/create-razorpay-order', {
        car_type: p.car_type, service_type: p.service_type, pincode: p.pincode,
        address: `${address.trim()}, ${p.area} - ${p.pincode}`, booking_date: p.booking_date, time_slot: p.time_slot,
      }));

      setStage('paying');
      let payment;
      if (order.mock) {
        // Development: backend has PAYMENT_MOCK=true, so skip the Razorpay sheet.
        payment = { razorpay_order_id: order.razorpay_order_id, razorpay_payment_id: `pay_mock_${Date.now()}`, razorpay_signature: 'mock' };
      } else {
        payment = await RazorpayCheckout.open({
          key: order.razorpay_key_id,
          order_id: order.razorpay_order_id,
          amount: Math.round(order.amount * 100),
          currency: 'INR',
          name: 'Cleanova',
          description: `${cap(p.car_type)} · ${cap(p.service_type)} wash`,
          prefill: { email: user.email, contact: user.phone, name: user.name || '' },
          theme: { color: '#0891b2' },
        });
      }

      setStage('verifying');
      const { data } = await api.post('/verify-payment', payment);
      navigation.reset({ index: 1, routes: [{ name: 'Pincode' }, { name: 'Success', params: { booking: data.booking } }] });
    } catch (e) {
      if (e?.code === 0 || e?.code === 2 || /cancel/i.test(e?.description || '')) {
        toast.info('Your slot is held for 15 minutes.', 'Payment cancelled');
      } else if (e?.response?.status === 409) {
        toast.error(e.message);
        navigation.goBack(); // slot taken — back to the picker
      } else {
        toast.error(e?.message || e?.description || 'Payment failed');
      }
    } finally {
      setStage('');
    }
  };

  const label = { order: 'Reserving your slot…', paying: 'Opening payment…', verifying: 'Confirming payment…' }[stage];

  return (
    <Screen>
      <Steps step={3} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView contentContainerClassName="p-5 gap-5" keyboardShouldPersistTaps="handled">
          <View>
            <Text className="mb-2 text-lg font-bold text-ink">Service address</Text>
            <TextInput value={address} onChangeText={setAddress} multiline placeholder="Flat / house no., building, street, landmark"
              className="min-h-24 rounded-2xl border border-slate-300 bg-white p-4 text-base text-ink" textAlignVertical="top" />
            <Text className="mt-2 text-sm text-slate-500">📍 {p.area}, {p.pincode}</Text>
          </View>

          <Card>
            <Text className="mb-2 text-lg font-bold text-ink">Booking summary</Text>
            <Row label="Vehicle" value={cap(p.car_type)} />
            <Row label="Package" value={`${cap(p.service_type)} wash`} />
            <Row label="Date" value={new Date(`${p.booking_date}T00:00:00`).toDateString()} />
            <Row label="Time" value={p.time_slot} />
            <View className="my-2 h-px bg-slate-200" />
            <Row label="To pay" value={inr(p.price)} bold />
          </Card>

          <View className="flex-row items-center rounded-2xl bg-emerald-50 p-4">
            <Text className="text-xl">🔒</Text>
            <Text className="ml-3 flex-1 text-sm text-emerald-900">Payments by Razorpay — UPI, cards & netbanking. Free cancellation until a partner is assigned.</Text>
          </View>
        </ScrollView>
        <View className="border-t border-slate-200 bg-white p-5">
          <Button title={label || `Pay ${inr(p.price)}`} loading={!!stage} disabled={address.trim().length < 10} onPress={pay} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
