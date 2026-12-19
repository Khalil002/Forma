import { router, Stack, useLocalSearchParams } from 'expo-router';
import { MoreVertical, Plus, X } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { useDbQuery } from '../../db/events';
import {
  addPlannedExercises, addPlannedSet, deletePlannedExercise, deletePlannedSet, getProgramWorkoutNode, movePlannedExercise,
  renameProgramWorkout, updatePlannedExercise, updatePlannedSet, type PlannedExerciseNode, type PlannedSet,
} from '../../repo/programs';
import { openPicker } from '../../state/picker';
import { Button, Card, Field, IconButton, Row, Screen, T } from '../../ui/components';
import { usePrefs } from '../../ui/hooks';
import { distanceConv, intFormat, intParse, NumInput, weightConv } from '../../ui/NumInput';
import { showSheet } from '../../ui/overlays';
import { NEXT_SET_TYPE, SetTypeTag } from '../../ui/SetTypeTag';
import { RestPicker } from '../../ui/RestPicker';
import { useColors } from '../../ui/theme';

function PlannedSetRow({ s, index, pe }: { s: PlannedSet; index: number; pe: PlannedExerciseNode }) {
  const c = useColors();
  const { t, unit, locale, prefs } = usePrefs();
  const w = useMemo(() => weightConv(unit, locale), [unit, locale]);
  const d = useMemo(() => distanceConv(prefs.lengthUnit, locale), [prefs.lengthUnit, locale]);
  const tt = pe.exercise?.trackingType ?? 'weight_reps';
  return (
    <Row gap={6}>
      <SetTypeTag type={s.setType} index={index} onPress={() => updatePlannedSet(s.id, { setType: NEXT_SET_TYPE[s.setType] })} />
      {tt === 'weight_reps' ? (
        <NumInput label={t('programWorkout.weight')} value={s.targetWeightG} {...w} decimal placeholder={unit} onCommit={(v) => updatePlannedSet(s.id, { targetWeightG: v })} style={{ flex: 1 }} />
      ) : null}
      {tt === 'weight_reps' || tt === 'bodyweight_reps' ? (
        <>
          <NumInput label={t('programWorkout.reps')} value={s.targetRepsMin} format={intFormat} parse={intParse} placeholder="8" onCommit={(v) => updatePlannedSet(s.id, { targetRepsMin: v })} style={{ flex: 1 }} />
          <T muted>–</T>
          <NumInput label={t('programWorkout.reps')} value={s.targetRepsMax} format={intFormat} parse={intParse} placeholder="12" onCommit={(v) => updatePlannedSet(s.id, { targetRepsMax: v })} style={{ flex: 1 }} />
        </>
      ) : null}
      {tt === 'distance_duration' ? (
        <NumInput label={t('programWorkout.distance')} value={s.targetDistanceCm} format={d.format} parse={d.parse} decimal placeholder={d.label} onCommit={(v) => updatePlannedSet(s.id, { targetDistanceCm: v })} style={{ flex: 1 }} />
      ) : null}
      {tt === 'duration' || tt === 'distance_duration' ? (
        <NumInput label={t('programWorkout.time')} value={s.targetDurationS} format={intFormat} parse={intParse} placeholder="s" onCommit={(v) => updatePlannedSet(s.id, { targetDurationS: v })} style={{ flex: 1 }} />
      ) : null}
      <IconButton icon={X} size={18} color={c.textMuted} label={t('workout.removeSet')} onPress={() => deletePlannedSet(s.id)} />
    </Row>
  );
}

function PlannedExerciseCard({ pe }: { pe: PlannedExerciseNode }) {
  const { t } = usePrefs();
  const tt = pe.exercise?.trackingType ?? 'weight_reps';
  return (
    <Card>
      <Row>
        <Pressable style={{ flex: 1 }} onPress={() => pe.exercise && router.push(`/exercise/${pe.exercise.id}`)}>
          <T variant="h3">{pe.exercise?.name ?? '?'}</T>
          <T variant="small" muted>{t(`tracking.${tt}`)}{pe.exercise?.unilateral ? ` · ${t('exercises.unilateral')}` : ''}</T>
        </Pressable>
        <IconButton
          icon={MoreVertical}
          label={pe.exercise?.name ?? ''}
          onPress={() =>
            showSheet(pe.exercise?.name, [
              { label: t('common.moveUp'), onPress: () => movePlannedExercise(pe.id, -1) },
              { label: t('common.moveDown'), onPress: () => movePlannedExercise(pe.id, 1) },
              { label: t('programWorkout.removeExercise'), destructive: true, onPress: () => deletePlannedExercise(pe.id) },
            ])
          }
        />
      </Row>
      {pe.sets.map((s, i) => (
        <PlannedSetRow key={s.id} s={s} pe={pe} index={pe.sets.slice(0, i + 1).filter((x) => x.setType === 'working').length} />
      ))}
      <Button title={t('programWorkout.addSet')} icon={Plus} variant="ghost" small onPress={() => addPlannedSet(pe.id)} />
      <Field
        placeholder={t('programWorkout.note')}
        defaultValue={pe.note ?? ''}
        maxLength={1000}
        onEndEditing={(e) => updatePlannedExercise(pe.id, { note: e.nativeEvent.text.trim() || null })}
      />
      <T variant="label" muted>{t('programWorkout.rest')}</T>
      <RestPicker value={pe.restOverrideS} nullLabel={t('programWorkout.restDefault')} onChange={(v) => updatePlannedExercise(pe.id, { restOverrideS: v })} />
    </Card>
  );
}

export default function ProgramWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = usePrefs();
  const found = useDbQuery(() => getProgramWorkoutNode(id), [id]);
  if (!found) return <Screen><T muted>…</T></Screen>;
  const { node, program } = found;
  return (
    <Screen>
      <Stack.Screen options={{ title: node.name }} />
      <T muted>{program.name}</T>
      <Field
        label={t('common.name')}
        defaultValue={node.name}
        maxLength={80}
        onEndEditing={(e) => e.nativeEvent.text.trim() && renameProgramWorkout(node.id, e.nativeEvent.text.trim())}
      />
      {node.exercises.length === 0 ? <T muted>{t('programWorkout.noExercises')}</T> : null}
      {node.exercises.map((pe) => <PlannedExerciseCard key={pe.id} pe={pe} />)}
      <View>
        <Button
          title={t('programWorkout.addExercise')}
          icon={Plus}
          variant="secondary"
          onPress={() => {
            openPicker((ids) => addPlannedExercises(node.id, ids));
            router.push('/exercise-picker');
          }}
        />
      </View>
    </Screen>
  );
}
