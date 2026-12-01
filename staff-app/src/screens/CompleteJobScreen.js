import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { api } from '../services/api';
import { Button, Screen, toast } from '../components/ui';

const QUICK = ['All good, car looks great', 'Existing scratches noted in photos', 'Stubborn stains partially removed', 'Customer not present, keys handed back'];

export default function CompleteJobScreen({ navigation, route }) {
  const { job } = route.params;
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(false);

  const complete = async () => {
    setLoading(true);
    try {
      await api.post('/complete-job', { booking_id: job.id, remarks });
      toast.success('Customer has been notified 🎉', 'Job completed');
      navigation.popToTop();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView contentContainerClassName="p-5" keyboardShouldPersistTaps="handled">
          <Text className="text-2xl font-extrabold text-ink">Wrap up #{job.booking_code}</Text>
          <Text className="mt-1 text-slate-500">Add notes for the customer. They'll get a push notification with your before/after photos.</Text>
          <View className="mt-5 flex-row flex-wrap gap-2">
            {QUICK.map((q) => (
              <Text key={q} onPress={() => setRemarks((r) => (r ? `${r}. ${q}` : q))}
                className="overflow-hidden rounded-full bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">+ {q}</Text>
            ))}
          </View>
          <TextInput value={remarks} onChangeText={setRemarks} multiline maxLength={1000} placeholder="Remarks (optional)"
            className="mt-4 min-h-32 rounded-2xl border border-slate-300 bg-white p-4 text-base text-ink" textAlignVertical="top" />
        </ScrollView>
        <View className="border-t border-slate-200 bg-white p-5">
          <Button title="Mark as completed" onPress={complete} loading={loading} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
