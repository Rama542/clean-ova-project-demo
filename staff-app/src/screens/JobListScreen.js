import { useCallback, useLayoutEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { useAuth } from '../context/AuthContext';
import { api, cap } from '../services/api';
import { Loading, toast } from '../components/ui';

const Tab = createMaterialTopTabNavigator();
const today = () => new Date().toLocaleDateString('en-CA');

function JobCard({ job, onPress }) {
  const isToday = job.booking_date === today();
  return (
    <Pressable onPress={onPress} className="mb-3 rounded-2xl border border-slate-200 bg-white p-4 active:bg-slate-50">
      <View className="flex-row items-center justify-between">
        <Text className="text-lg font-extrabold text-ink">{job.time_slot}</Text>
        <Text className={`text-xs font-bold ${isToday ? 'text-brand-700' : 'text-slate-500'}`}>{isToday ? 'TODAY' : job.booking_date}</Text>
      </View>
      <Text className="mt-1 font-semibold text-ink">{cap(job.car_type)} · {cap(job.service_type)} wash</Text>
      <Text className="mt-1 text-sm text-slate-500" numberOfLines={2}>📍 {job.address}</Text>
      <View className="mt-3 flex-row items-center justify-between">
        <Text className="text-sm text-slate-600">{job.customer_name} · #{job.booking_code}</Text>
        <Text className="font-bold text-brand-700">Open ›</Text>
      </View>
    </Pressable>
  );
}

function JobTab({ status, navigation }) {
  const [jobs, setJobs] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/staff/jobs', { params: { status } });
      setJobs(data.jobs);
    } catch (e) {
      toast.error(e.message);
      setJobs((j) => j || []);
    }
  }, [status]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!jobs) return <Loading />;
  return (
    <FlatList data={jobs} keyExtractor={(j) => String(j.id)} className="bg-slate-50" contentContainerClassName="p-4"
      renderItem={({ item }) => <JobCard job={item} onPress={() => navigation.navigate('JobDetail', { job: item })} />}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      ListEmptyComponent={<View className="mt-20 items-center"><Text className="text-4xl">☕</Text>
        <Text className="mt-2 font-semibold text-slate-500">Nothing here right now</Text></View>} />
  );
}

export default function JobListScreen({ navigation }) {
  const { staff, signOut } = useAuth();
  useLayoutEffect(() => {
    navigation.setOptions({
      title: `Hi, ${staff.name.split(' ')[0]}`,
      headerRight: () => <Pressable onPress={signOut} hitSlop={10}><Text className="font-semibold text-slate-500">Sign out</Text></Pressable>,
    });
  }, [navigation, staff, signOut]);

  return (
    <Tab.Navigator screenOptions={{
      tabBarActiveTintColor: '#0891b2', tabBarInactiveTintColor: '#64748b', tabBarIndicatorStyle: { backgroundColor: '#0891b2', height: 3 },
      tabBarLabelStyle: { fontWeight: '700', textTransform: 'none', fontSize: 14 }, tabBarStyle: { backgroundColor: '#f8fafc' },
    }}>
      <Tab.Screen name="Upcoming">{(p) => <JobTab status="upcoming" {...p} navigation={navigation} />}</Tab.Screen>
      <Tab.Screen name="In Progress">{(p) => <JobTab status="in_progress" {...p} navigation={navigation} />}</Tab.Screen>
      <Tab.Screen name="Completed">{(p) => <JobTab status="completed" {...p} navigation={navigation} />}</Tab.Screen>
    </Tab.Navigator>
  );
}
