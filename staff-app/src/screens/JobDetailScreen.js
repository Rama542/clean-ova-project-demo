import { useCallback, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api, cap } from '../services/api';
import { Button, Card, Screen, toast } from '../components/ui';
import PartnerOtpModal from './PartnerOtpModal';

function Step({ n, title, done, active }) {
  return (
    <View className="flex-row items-center py-2">
      <View className={`h-8 w-8 items-center justify-center rounded-full ${done ? 'bg-emerald-500' : active ? 'bg-brand-600' : 'bg-slate-200'}`}>
        <Text className={`font-bold ${done || active ? 'text-white' : 'text-slate-500'}`}>{done ? '✓' : n}</Text>
      </View>
      <Text className={`ml-3 text-base ${active ? 'font-bold text-ink' : done ? 'text-slate-500' : 'text-slate-400'}`}>{title}</Text>
    </View>
  );
}

export default function JobDetailScreen({ navigation, route }) {
  const [job, setJob] = useState(route.params.job);
  const [otpOpen, setOtpOpen] = useState(false);

  // Refresh this job whenever we come back from the camera/complete screens.
  useFocusEffect(useCallback(() => {
    api.get('/staff/jobs').then(({ data }) => {
      const fresh = data.jobs.find((j) => j.id === route.params.job.id);
      if (fresh) setJob(fresh);
    }).catch((e) => toast.error(e.message));
  }, [route.params.job.id]));

  const navigate = () => {
    const dest = encodeURIComponent(job.address);
    Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`)
      .catch(() => toast.error('Could not open Google Maps'));
  };
  const call = () => Linking.openURL(`tel:${job.customer_phone}`).catch(() => toast.error('Calling is not available'));

  const started = job.job_status !== 'assigned';
  const hasBefore = !!job.before_photos?.length;
  const hasAfter = !!job.after_photos?.length;
  const completed = job.job_status === 'completed';

  let action = null;
  if (!started) action = <Button title="Arrived — enter start OTP" onPress={() => setOtpOpen(true)} />;
  else if (!hasBefore) action = <Button title="Take 4 before photos" onPress={() => navigation.navigate('InspectionCamera', { job, phase: 'before' })} />;
  else if (!hasAfter) action = <Button title="Wash done — take 4 after photos" onPress={() => navigation.navigate('InspectionCamera', { job, phase: 'after' })} />;
  else if (!completed) action = <Button title="Complete job" onPress={() => navigation.navigate('CompleteJob', { job })} />;

  return (
    <Screen>
      <ScrollView contentContainerClassName="p-5 gap-4">
        <Card>
          <Text className="text-sm font-semibold text-slate-500">#{job.booking_code} · {job.booking_date}</Text>
          <Text className="mt-1 text-2xl font-extrabold text-ink">{job.time_slot} · {cap(job.car_type)}</Text>
          <Text className="text-base font-semibold text-brand-700">{cap(job.service_type)} wash</Text>
        </Card>

        <Card>
          <Text className="font-bold text-ink">{job.customer_name}</Text>
          <Text className="mt-1 text-slate-600">{job.address}</Text>
          <View className="mt-4 flex-row gap-3">
            <Button title="Navigate" variant="dark" className="h-12 flex-1" onPress={navigate} icon={<Text className="text-white">🧭</Text>} />
            <Button title="Call" variant="outline" className="h-12 flex-1" onPress={call} icon={<Text>📞</Text>} />
          </View>
        </Card>

        <Card>
          <Text className="mb-1 font-bold text-ink">Job checklist</Text>
          <Step n={1} title="Verify customer start OTP" done={started} active={!started} />
          <Step n={2} title="4 before photos" done={hasBefore} active={started && !hasBefore} />
          <Step n={3} title="Wash + 4 after photos" done={hasAfter} active={hasBefore && !hasAfter} />
          <Step n={4} title="Complete & notify customer" done={completed} active={hasAfter && !completed} />
        </Card>
        {completed && job.staff_remarks && <Text className="text-slate-500">Remarks: {job.staff_remarks}</Text>}
      </ScrollView>
      {action && <View className="border-t border-slate-200 bg-white p-5">{action}</View>}

      <PartnerOtpModal visible={otpOpen} job={job} onClose={() => setOtpOpen(false)}
        onVerified={() => { setOtpOpen(false); setJob({ ...job, job_status: 'in_progress' }); }} />
    </Screen>
  );
}
