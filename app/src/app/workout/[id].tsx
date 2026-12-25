import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useDbQuery } from '../../db/events';
import { deleteWorkout, getWorkoutTree, updateWorkoutNote, workoutPrs, workoutSummary } from '../../repo/workouts';
import { Badge, Card, Field, IconButton, Row, Screen, Stat, T } from '../../ui/components';
import { formatDate, formatDuration, formatTime, formatVolume } from '../../ui/format';
import { usePrefs } from '../../ui/hooks';
import { confirm } from '../../ui/overlays';
import { useColors } from '../../ui/theme';
import { ExerciseBlock } from '../../ui/workout/ExerciseBlock';

export default function WorkoutDetail() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, unit, locale } = usePrefs();
  const tree = useDbQuery(() => getWorkoutTree(id), [id]);
  const prs = useDbQuery(() => workoutPrs(id), [id]);
  const summary = useDbQuery(() => workoutSummary(id), [id]);
  if (!tree || !summary) return <Screen><T muted>…</T></Screen>;
  return (
    <Screen>
      <Stack.Screen
        options={{
          title: tree.name,
          headerRight: () => (
            <IconButton
              icon={Trash2}
              color={c.danger}
              label={t('common.delete')}
              onPress={() =>
                confirm({
                  title: t('common.delete'), message: t('history.deleteConfirm'), confirmLabel: t('common.delete'), cancelLabel: t('common.cancel'), destructive: true,
                  onConfirm: () => {
                    deleteWorkout(tree.id);
                    router.back();
                  },
                })
              }
            />
          ),
        }}
      />
      <T muted>
        {formatDate(tree.startedAt, locale)} · {formatTime(tree.startedAt, locale)}
        {tree.finishedAt ? `–${formatTime(tree.finishedAt, locale)}` : ''}
        {tree.programNameSnapshot ? ` · ${tree.programNameSnapshot}` : ''}
      </T>
      {tree.autoFinished ? <Row><Badge tone="muted" label={t('history.autoFinished')} /></Row> : null}
      <Card>
        <Row>
          <Stat label={t('summary.duration')} value={formatDuration(summary.durationMs)} />
          <Stat label={t('summary.volume')} value={formatVolume(summary.volumeG, unit, locale)} />
          <Stat label={t('summary.sets')} value={String(summary.doneSets)} />
        </Row>
      </Card>
      {tree.exercises.map((we) => <ExerciseBlock key={we.id} we={we} prs={prs} mode="edit" />)}
      <Field label={t('workout.note')} defaultValue={tree.note ?? ''} multiline maxLength={1000} onEndEditing={(e) => updateWorkoutNote(tree.id, e.nativeEvent.text)} />
    </Screen>
  );
}
