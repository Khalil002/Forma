import { router } from 'expo-router';
import { MoreVertical, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import type { PrKind } from '../../domain';
import {
  addSet, moveExercise, previousPerformance, removeExercise, replaceExercise, replaceKeepsSets, updateExerciseNote, type WorkoutExerciseNode,
} from '../../repo/workouts';
import { openPicker } from '../../state/picker';
import { Button, Card, Field, IconButton, Row, T } from '../components';
import { usePrefs } from '../hooks';
import { confirm, showSheet } from '../overlays';
import { restLabel } from '../RestPicker';
import { useColors } from '../theme';
import { SetRow, type SetRowMode } from './SetRow';

export function ExerciseBlock({ we, prs, mode }: { we: WorkoutExerciseNode; prs: Map<string, PrKind[]>; mode: SetRowMode }) {
  const c = useColors();
  const { t, unit } = usePrefs();
  const [noteOpen, setNoteOpen] = useState(!!we.note);
  const previous = useMemo(() => previousPerformance(we.exerciseId, we.workoutId), [we.exerciseId, we.workoutId]);
  const ex = we.exercise;
  if (!ex) return null;
  // Personal note first, then the program note appended (EXER-05).
  const notes = [we.personalNote, we.programNote].filter((n) => n && n.trim()).join('\n');

  const replace = () => {
    openPicker(([id]) => {
      const go = () => replaceExercise(we.id, id);
      if (replaceKeepsSets(we.id, id)) go();
      else confirm({ title: t('workout.replace'), message: t('workout.replaceLoses'), confirmLabel: t('common.confirm'), cancelLabel: t('common.cancel'), onConfirm: go });
    }, true);
    router.push('/exercise-picker');
  };

  const menu = () =>
    showSheet(ex.name, [
      ...(mode === 'active' ? [{ label: t('workout.replace'), onPress: replace }] : []),
      { label: t('workout.exerciseNote'), onPress: () => setNoteOpen(true) },
      { label: t('common.moveUp'), onPress: () => moveExercise(we.id, -1) },
      { label: t('common.moveDown'), onPress: () => moveExercise(we.id, 1) },
      { label: t('common.remove'), destructive: true, onPress: () => removeExercise(we.id) },
    ]);

  const tt = ex.trackingType;
  const headers =
    tt === 'weight_reps' || tt === 'bodyweight_reps'
      ? [unit, ex.unilateral ? `${t('workout.reps')} ${t('workout.left')}` : t('workout.reps'), ...(ex.unilateral ? [`${t('workout.reps')} ${t('workout.right')}`] : [])]
      : tt === 'duration'
        ? ex.unilateral ? [`${t('workout.left')} (s)`, `${t('workout.right')} (s)`] : [`${t('workout.time')} (s)`]
        : [t('workout.distance'), `${t('workout.time')} (s)`];

  // Working sets are numbered 1, 2, 3...; warm-up and drop sets show a letter instead.
  const numbers = we.sets.reduce<number[]>((acc, s) => [...acc, (acc[acc.length - 1] ?? 0) + (s.setType === 'working' ? 1 : 0)], []);
  return (
    <Card style={{ paddingHorizontal: 10 }}>
      <Row>
        <Pressable style={{ flex: 1, paddingLeft: 6 }} onPress={() => router.push(`/exercise/${ex.id}`)} accessibilityRole="link">
          <T variant="h3" color={c.primary}>{ex.name}</T>
          {mode === 'active' && we.restS ? <T variant="small" muted>{t('programWorkout.rest')} {restLabel(we.restS)}</T> : null}
        </Pressable>
        <IconButton icon={MoreVertical} label={ex.name} onPress={menu} />
      </Row>
      {notes ? <T variant="small" muted style={{ paddingHorizontal: 6 }}>{notes}</T> : null}
      {noteOpen ? (
        <Field placeholder={t('workout.exerciseNote')} defaultValue={we.note ?? ''} maxLength={1000} onEndEditing={(e) => updateExerciseNote(we.id, e.nativeEvent.text.trim())} />
      ) : null}
      <View style={{ flexDirection: 'row', gap: 6, paddingTop: 4 }}>
        <T variant="small" muted style={{ width: 36, textAlign: 'center' }}>{t('workout.set')}</T>
        <T variant="small" muted style={{ width: 64 }}>{t('workout.previous')}</T>
        {headers.map((h) => <T key={h} variant="small" muted style={{ flex: 1, textAlign: 'center' }}>{h}</T>)}
        {mode === 'active' ? <View style={{ width: 44 }} /> : null}
      </View>
      {we.sets.map((s, i) => (
        <SetRow key={s.id} s={s} index={numbers[i]} ex={ex} previous={previous[i]} prs={prs.get(s.id)} mode={mode} restS={we.restS} />
      ))}
      {mode === 'active' ? <Button title={t('workout.addSet')} icon={Plus} variant="ghost" small onPress={() => addSet(we.id)} /> : null}
    </Card>
  );
}
