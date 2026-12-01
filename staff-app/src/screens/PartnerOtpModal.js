import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { api } from '../services/api';
import { Button, toast } from '../components/ui';

/** Partner enters the 4-digit start OTP the customer sees in their app. */
export default function PartnerOtpModal({ visible, job, onClose, onVerified }) {
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);

  const verify = async () => {
    setLoading(true);
    setError('');
    try {
      await api.post('/partner/verify-otp', { booking_id: job.id, entered_otp: otp });
      toast.success('Job started — take the before photos now.', 'OTP verified');
      setOtp('');
      onVerified();
    } catch (e) {
      setError(e.message);
      setOtp('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onShow={() => setTimeout(() => input.current?.focus(), 150)}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end bg-black/50">
        <View className="rounded-t-3xl bg-white p-6 pb-10">
          <View className="flex-row items-center justify-between">
            <Text className="text-xl font-extrabold text-ink">Enter start OTP</Text>
            <Pressable onPress={onClose} hitSlop={12}><Text className="text-2xl text-slate-400">✕</Text></Pressable>
          </View>
          <Text className="mt-1 text-slate-500">Ask {job?.customer_name || 'the customer'} for the 4-digit code shown in their Cleanova app.</Text>

          <Pressable onPress={() => input.current?.focus()} className="my-6 flex-row justify-center gap-3">
            {[0, 1, 2, 3].map((i) => (
              <View key={i} className={`h-16 w-14 items-center justify-center rounded-2xl border-2 ${error ? 'border-red-400 bg-red-50'
                : otp.length === i ? 'border-brand-600' : 'border-slate-200'}`}>
                <Text className="text-3xl font-extrabold text-ink">{otp[i] || ''}</Text>
              </View>
            ))}
          </Pressable>
          <TextInput ref={input} value={otp} onChangeText={(t) => { setError(''); setOtp(t.replace(/\D/g, '').slice(0, 4)); }}
            keyboardType="number-pad" maxLength={4} className="absolute h-0 w-0 opacity-0" textContentType="oneTimeCode" />
          {!!error && <Text className="-mt-3 mb-4 text-center font-semibold text-red-600">{error}</Text>}
          <Button title="Verify & start job" onPress={verify} loading={loading} disabled={otp.length !== 4} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
