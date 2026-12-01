import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Toast from 'react-native-toast-message';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Loading } from './components/ui';
import StaffLoginScreen from './screens/StaffLoginScreen';
import JobListScreen from './screens/JobListScreen';
import JobDetailScreen from './screens/JobDetailScreen';
import InspectionCameraScreen from './screens/InspectionCameraScreen';
import CompleteJobScreen from './screens/CompleteJobScreen';

const Stack = createNativeStackNavigator();
const header = { headerTintColor: '#0f172a', headerTitleStyle: { fontWeight: '700' }, headerShadowVisible: false, headerStyle: { backgroundColor: '#f8fafc' } };

function Routes() {
  const { staff, booting } = useAuth();
  if (booting) return <Loading />;
  return (
    <Stack.Navigator screenOptions={header}>
      {!staff ? (
        <Stack.Screen name="StaffLogin" component={StaffLoginScreen} options={{ headerShown: false }} />
      ) : (
        <>
          <Stack.Screen name="Jobs" component={JobListScreen} options={{ title: 'My jobs' }} />
          <Stack.Screen name="JobDetail" component={JobDetailScreen} options={{ title: 'Job details' }} />
          <Stack.Screen name="InspectionCamera" component={InspectionCameraScreen} options={({ route }) => ({ title: route.params.phase === 'before' ? 'Before photos' : 'After photos' })} />
          <Stack.Screen name="CompleteJob" component={CompleteJobScreen} options={{ title: 'Complete job' }} />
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
