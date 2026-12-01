import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

export const toast = {
  error: (msg) => Toast.show({ type: 'error', text1: 'Something went wrong', text2: msg }),
  success: (msg, title = 'Done') => Toast.show({ type: 'success', text1: title, text2: msg }),
  info: (msg, title) => Toast.show({ type: 'info', text1: title || msg, text2: title ? msg : undefined }),
};

export function Screen({ children, className = '' }) {
  return (
    <SafeAreaView edges={['bottom']} className={`flex-1 bg-slate-50 ${className}`}>
      {children}
    </SafeAreaView>
  );
}

export function Button({ title, onPress, loading, disabled, variant = 'primary', icon, className = '' }) {
  const styles = {
    primary: 'bg-brand-600 active:bg-brand-700',
    dark: 'bg-ink active:bg-slate-800',
    outline: 'bg-white border border-slate-300 active:bg-slate-100',
  };
  const text = variant === 'outline' ? 'text-ink' : 'text-white';
  const off = disabled || loading;
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityState={{ disabled: off, busy: !!loading }}
      className={`h-14 flex-row items-center justify-center rounded-2xl px-5 ${styles[variant]} ${off ? 'opacity-50' : ''} ${className}`}>
      {loading ? <ActivityIndicator color={variant === 'outline' ? '#0891b2' : '#fff'} />
        : <>{icon}<Text className={`text-base font-bold ${text} ${icon ? 'ml-2' : ''}`}>{title}</Text></>}
    </Pressable>
  );
}

export function Card({ children, selected, onPress, className = '' }) {
  const Comp = onPress ? Pressable : View;
  return (
    <Comp onPress={onPress} accessibilityState={onPress ? { selected: !!selected } : undefined}
      className={`rounded-2xl border-2 bg-white p-4 ${selected ? 'border-brand-600 bg-brand-50' : 'border-slate-200'} ${className}`}>
      {children}
    </Comp>
  );
}

export function Steps({ step, total = 5 }) {
  return (
    <View className="flex-row gap-1.5 px-5 pt-3">
      {Array.from({ length: total }, (_, i) => (
        <View key={i} className={`h-1.5 flex-1 rounded-full ${i < step ? 'bg-brand-600' : 'bg-slate-200'}`} />
      ))}
    </View>
  );
}

export function Loading() {
  return <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#0891b2" /></View>;
}
