import { router, useLocalSearchParams } from 'expo-router';
import { Trophy } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { workoutSummary } from '../../repo/workouts';
import { Badge, Button, Card, Row, Stat, T } from '../../ui/components';
import { formatDuration, formatVolume, weightLabel } from '../../ui/format';
import { usePrefs } from '../../ui/hooks';
import { space, useColors } from '../../ui/theme';

export default function Summary() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, unit, locale } = usePrefs();
  const s = workoutSummary(id);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, padding: space.xl, paddingTop: insets.top + 48, paddingBottom: insets.bottom + space.xl, gap: space.lg }}>
      <T variant="title">{t('summary.title')}</T>
      {s ? (
        <>
          <Card>
            <Row>
              <Stat label={t('summary.duration')} value={formatDuration(s.durationMs)} />
              <Stat label={t('summary.volume')} value={formatVolume(s.volumeG, unit, locale)} />
              <Stat label={t('summary.sets')} value={String(s.doneSets)} />
            </Row>
          </Card>
          <Card>
            <Row>
              <Trophy size={20} color={c.record} />
              <T variant="h3">{t('summary.records')}</T>
            </Row>
            {s.prs.length === 0 ? <T muted>{t('summary.noRecords')}</T> : null}
            {s.prs.map((p, i) => (
              <View key={i} style={{ gap: 4 }}>
                <T>{p.exerciseName} · {p.weightG ? `${weightLabel(p.weightG, unit, locale)} × ` : ''}{p.reps}</T>
                <Row style={{ flexWrap: 'wrap' }}>{p.kinds.map((k) => <Badge key={k} label={t(`pr.${k}`)} />)}</Row>
              </View>
            ))}
          </Card>
        </>
      ) : null}
      <View style={{ flex: 1 }} />
      <Button title={t('summary.view')} variant="secondary" onPress={() => router.replace(`/workout/${id}`)} />
      <Button title={t('summary.done')} onPress={() => router.replace('/')} />
    </View>
  );
}
