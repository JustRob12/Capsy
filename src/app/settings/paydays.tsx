import { router } from 'expo-router';
import { View } from 'react-native';
import { MainBadge, payDaysText } from '@/components/payday-picker';
import { Button, Card, IconTile, Press, Row, s, Screen, T } from '@/components/ui';
import { mainJob, nextPay } from '@/domain/budget';
import { fromKey, longDate, monthYear } from '@/domain/dates';
import { peso } from '@/domain/money';
import { useNow, useStore } from '@/store';

export default function Paydays() {
  const settings = useStore((x) => x.settings);
  const now = useNow();
  const { jobs } = settings;
  const main = mainJob(settings);
  const add = () => router.push('/settings/job');
  if (!jobs.length) return (
    <Screen title="Jobs and paydays">
      <Card i={0} pad={4} style={{ paddingHorizontal: 16 }}><Row icon="briefcase" title="No job added" sub="Home shows your total money" last /></Card>
      <Button label="Add a job" kind="soft" onPress={add} />
      <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>Add a job to see what is safe to spend until payday. You can remove it later.</T>
    </Screen>
  );
  return (
    <Screen title="Jobs and paydays">
      {jobs.map((job, i) => (
        <Card key={job.id} i={i} pad={0}>
          <Press scale={0.98} onPress={() => router.push({ pathname: '/settings/job', params: { id: job.id } })} accessibilityLabel={`Edit ${job.name}`} style={[s.row, { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }]}>
            <IconTile name="briefcase" />
            <View style={{ flex: 1 }}><T t="headline" numberOfLines={1}>{job.name}</T>{!!job.start && <T t="foot" c="slateDeep">Since {monthYear(fromKey(job.start))}</T>}</View>
            {job.id === main.id && <MainBadge />}
            <T t="subStrong" c="deep">Edit</T>
          </Press>
          <View style={{ paddingHorizontal: 16, paddingBottom: 4 }}>
            <Row title="Next payday" right={longDate(nextPay(job, now))} chevron onPress={() => router.push({ pathname: '/payday', params: { job: job.id } })} />
            <Row title="Paid on" right={payDaysText(job)} />
            <Row title="Take-home pay" right={peso(job.takeHome)} last />
          </View>
        </Card>
      ))}
      <Button label="Add a job" kind="soft" onPress={add} />
      <T t="foot" c="slateDeep" style={{ paddingHorizontal: 4 }}>Your spending resets on your main job's payday. Pay from other jobs is added the day it arrives.</T>
    </Screen>
  );
}
