import { router, Stack } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { useDbQuery } from '../../db/events';
import {
  addExercises, discardWorkout, finishWorkout, getInProgress, getWorkoutTree, hasDoneSets, updateWorkoutMeta, updateWorkoutNote, workoutPrs,
} from '../../repo/workouts';
import { openPicker } from '../../state/picker';
import { stopRest } from '../../timer/restTimer';
import { Button, Empty, Field, Screen, T } from '../../ui/components';
import { formatDuration } from '../../ui/format';
import { usePrefs } from '../../ui/hooks';
import { confirm } from '../../ui/overlays';
import { useColors } from '../../ui/theme';
import { ExerciseBlock } from '../../ui/workout/ExerciseBlock';
import { RestBar } from '../../ui/workout/RestBar';

function Elapsed({ since }: { since: number }) {
  const c = useColors();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(h);
  }, []);
  return <T variant="small" color={c.textMuted} style={{ fontVariant: ['tabular-nums'] }}>{formatDuration(now - since)}</T>;
}

export default function ActiveWorkout() {
  const { t } = usePrefs();
  const current = useDbQuery(getInProgress);
  const tree = useDbQuery(() => (current ? getWorkoutTree(current.id) : undefined), [current?.id]);
  const prs = useDbQuery(() => (current ? workoutPrs(current.id) : new Map()), [current?.id]);

  if (!current || !tree) {
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        <Empty title={t('history.empty')} />
      </Screen>
    );
  }

  const finish = () => {
    if (!hasDoneSets(tree.id)) {
      confirm({
        title: t('workout.finishConfirm'), message: t('workout.finishEmpty'), confirmLabel: t('workout.discard'), cancelLabel: t('common.cancel'), destructive: true,
        onConfirm: () => {
          stopRest();
          discardWorkout(tree.id);
          router.back();
        },
      });
      return;
    }
    const undone = tree.exercises.some((e) => e.sets.some((s) => !s.done));
    confirm({
      title: t('workout.finishConfirm'), message: undone ? t('workout.finishUndone') : undefined, confirmLabel: t('workout.finish'), cancelLabel: t('common.cancel'),
      onConfirm: () => {
        stopRest();
        finishWorkout(tree.id);
        router.replace({ pathname: '/workout/summary', params: { id: tree.id } });
      },
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <View>
              <T variant="h3" numberOfLines={1}>{tree.name}</T>
              <Elapsed since={tree.startedAt} />
            </View>
          ),
          headerRight: () => <Button title={t('workout.finish')} small onPress={finish} />,
        }}
      />
      <Screen>
        <RestBar />
        {tree.exercises.length === 0 ? <T muted style={{ textAlign: 'center', paddingVertical: 24 }}>{t('workout.empty')}</T> : null}
        {tree.exercises.map((we) => <ExerciseBlock key={we.id} we={we} prs={prs} mode="active" />)}
        <Button
          title={t('workout.addExercise')}
          icon={Plus}
          variant="secondary"
          onPress={() => {
            openPicker((ids) => addExercises(tree.id, ids));
            router.push('/exercise-picker');
          }}
        />
        <Field label={t('common.name')} defaultValue={tree.name} maxLength={80} onEndEditing={(e) => e.nativeEvent.text.trim() && updateWorkoutMeta(tree.id, { name: e.nativeEvent.text.trim() })} />
        <Field label={t('workout.note')} defaultValue={tree.note ?? ''} multiline maxLength={1000} onEndEditing={(e) => updateWorkoutNote(tree.id, e.nativeEvent.text)} />
        <Button
          title={t('workout.discard')}
          variant="danger"
          onPress={() =>
            confirm({
              title: t('workout.discard'), message: t('workout.discardConfirm'), confirmLabel: t('workout.discard'), cancelLabel: t('common.cancel'), destructive: true,
              onConfirm: () => {
                stopRest();
                discardWorkout(tree.id);
                router.back();
              },
            })
          }
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
