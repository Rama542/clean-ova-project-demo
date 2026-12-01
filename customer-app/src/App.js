import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Toast from 'react-native-toast-message';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Loading } from './components/ui';
import LoginScreen from './screens/LoginScreen';
import CompleteProfileScreen from './screens/CompleteProfileScreen';
import PincodeScreen from './screens/PincodeScreen';
import VehiclePricingScreen from './screens/VehiclePricingScreen';
import SlotPickerScreen from './screens/SlotPickerScreen';
import CheckoutScreen from './screens/CheckoutScreen';
import SuccessScreen from './screens/SuccessScreen';
import MyBookingsScreen from './screens/MyBookingsScreen';

const Stack = createNativeStackNavigator();
const header = { headerTintColor: '#0f172a', headerTitleStyle: { fontWeight: '700' }, headerShadowVisible: false, headerStyle: { backgroundColor: '#f8fafc' } };

function Routes() {
  const { user, booting } = useAuth();
  if (booting) return <Loading />;

  return (
    <Stack.Navigator screenOptions={header}>
      {!user ? (
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      ) : !user.phone ? (
        <Stack.Screen name="CompleteProfile" component={CompleteProfileScreen} options={{ title: 'Almost there' }} />
      ) : (
        <>
          <Stack.Screen name="Pincode" component={PincodeScreen} options={{ headerShown: false }} />
          <Stack.Screen name="VehiclePricing" component={VehiclePricingScreen} options={{ title: 'Choose your wash' }} />
          <Stack.Screen name="SlotPicker" component={SlotPickerScreen} options={{ title: 'Pick a time' }} />
          <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ title: 'Checkout' }} />
          <Stack.Screen name="Success" component={SuccessScreen} options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="MyBookings" component={MyBookingsScreen} options={{ title: 'My bookings' }} />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer>
          <StatusBar style="dark" />
          <Routes />
        </NavigationContainer>
        <Toast topOffset={56} />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
