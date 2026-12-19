import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { TrackingType } from '../../domain';
import { createCustomExercise, EQUIPMENT, ExerciseError, getExercise, isUsedInWorkouts, MUSCLES, updateCustomExercise } from '../../repo/exercises';
import { Button, Chip, Field, Row, Screen, T } from '../../ui/components';
import { usePrefs } from '../../ui/hooks';
import { useColors } from '../../ui/theme';

const TRACKING: TrackingType[] = ['weight_reps', 'bodyweight_reps', 'duration', 'distance_duration'];

export default function EditExercise() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { t } = usePrefs();
  const current = id ? getExercise(id) : undefined;
  const locked = current ? isUsedInWorkouts(current.id) : false;
  const [name, setName] = useState(current?.name ?? '');
  const [tracking, setTracking] = useState<TrackingType>(current?.trackingType ?? 'weight_reps');
  const [unilateral, setUnilateral] = useState(current?.unilateral ?? false);
  const [muscle, setMuscle] = useState(current?.primaryMuscle ?? 'chest');
  const [equipment, setEquipment] = useState(current?.equipment ?? 'barbell');
  const [description, setDescription] = useState(current?.description ?? '');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const input = { name, trackingType: tracking, unilateral, primaryMuscle: muscle, equipment, description: description.trim() || null };
    try {
      if (current) updateCustomExercise(current.id, input);
      else createCustomExercise(input);
      router.back();
    } catch (e) {
      if (e instanceof ExerciseError) setError(t(`errors.${e.code}`));
      else throw e;
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: current ? t('exercises.editTitle') : t('exercises.newTitle') }} />
      <Field label={t('common.name')} value={name} onChangeText={(v) => { setName(v); setError(null); }} maxLength={80} />
      {error ? <T color={c.danger}>{error}</T> : null}
      <View style={{ gap: 8, opacity: locked ? 0.5 : 1 }}>
        <T variant="label" muted>{t('exercises.tracking')}</T>
        <Row style={{ flexWrap: 'wrap' }}>
          {TRACKING.map((k) => <Chip key={k} label={t(`tracking.${k}`)} selected={tracking === k} onPress={() => !locked && setTracking(k)} />)}
        </Row>
        {tracking !== 'distance_duration' ? (
          <Row>
            <Chip label={t('exercises.unilateral')} selected={unilateral} onPress={() => !locked && setUnilateral(!unilateral)} />
          </Row>
        ) : null}
        {locked ? <T variant="small" muted>{t('errors.locked_after_use')}</T> : null}
      </View>
      <T variant="label" muted>{t('exercises.primaryMuscle')}</T>
      <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
        {MUSCLES.map((m) => <Chip key={m} label={t(`muscle.${m}`)} selected={muscle === m} onPress={() => setMuscle(m)} />)}
      </ScrollView>
      <T variant="label" muted>{t('exercises.equipment')}</T>
      <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
        {EQUIPMENT.map((m) => <Chip key={m} label={t(`equipment.${m}`)} selected={equipment === m} onPress={() => setEquipment(m)} />)}
      </ScrollView>
      <Field label={t('exercises.instructions')} value={description} onChangeText={setDescription} multiline maxLength={2000} />
      <Button title={t('common.save')} disabled={!name.trim()} onPress={save} />
    </Screen>
  );
}
