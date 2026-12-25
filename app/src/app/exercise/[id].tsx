import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pencil } from 'lucide-react-native';
import { Image, ScrollView, View } from 'react-native';
import { useDbQuery } from '../../db/events';
import { getExercise, getNote, imageUrls, setArchived, setNote } from '../../repo/exercises';
import { exerciseRecords } from '../../repo/workouts';
import { Badge, Button, Card, Field, IconButton, Row, Screen, Stat, T } from '../../ui/components';
import { formatVolume, weightLabel } from '../../ui/format';
import { usePrefs } from '../../ui/hooks';
import { showToast } from '../../ui/overlays';
import { radius } from '../../ui/theme';

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, unit, locale } = usePrefs();
  const ex = useDbQuery(() => getExercise(id), [id]);
  const note = useDbQuery(() => getNote(id), [id]);
  const rec = useDbQuery(() => exerciseRecords(id), [id]);
  if (!ex) return <Screen><T muted>…</T></Screen>;
  const images = imageUrls(ex);
  const reps = rec ? Object.entries(rec.repPrs).map(([r, g]) => [Number(r), g] as const).sort((a, b) => a[0] - b[0]) : [];
  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: ex.kind === 'custom' ? () => <IconButton icon={Pencil} label={t('common.edit')} onPress={() => router.push({ pathname: '/exercise/edit', params: { id: ex.id } })} /> : undefined,
        }}
      />
      <T variant="h2">{ex.name}</T>
      <Row style={{ flexWrap: 'wrap' }}>
        <Badge tone="muted" label={t(`muscle.${ex.primaryMuscle}`, { defaultValue: ex.primaryMuscle })} />
        <Badge tone="muted" label={t(`equipment.${ex.equipment}`, { defaultValue: ex.equipment })} />
        <Badge tone="muted" label={t(`tracking.${ex.trackingType}`)} />
        {ex.unilateral ? <Badge tone="muted" label={t('exercises.unilateral')} /> : null}
        {ex.kind === 'custom' ? <Badge tone="primary" label={t('exercises.custom')} /> : null}
      </Row>
      {images.length > 0 ? (
        <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
          {images.map((u) => <Image key={u} source={{ uri: u }} style={{ width: 220, height: 165, borderRadius: radius.md, backgroundColor: '#ccc' }} accessibilityIgnoresInvertColors />)}
        </ScrollView>
      ) : null}

      <Card>
        <T variant="h3">{t('exercises.records')}</T>
        {!rec || rec.sessions === 0 ? (
          <T muted>{t('exercises.noRecords')}</T>
        ) : (
          <>
            <T variant="small" muted>{t('exercises.sessions', { count: rec.sessions })}</T>
            {ex.trackingType === 'weight_reps' || ex.trackingType === 'bodyweight_reps' ? (
              <Row>
                <Stat label={t('exercises.maxWeight')} value={rec.maxWeightG != null ? weightLabel(rec.maxWeightG, unit, locale) : '–'} />
                <Stat label={t('exercises.e1rm')} value={rec.e1rmG != null ? weightLabel(rec.e1rmG, unit, locale) : '–'} />
              </Row>
            ) : null}
            {rec.bestSessionVolumeG ? <Stat label={t('exercises.bestVolume')} value={formatVolume(rec.bestSessionVolumeG, unit, locale)} /> : null}
            {reps.length > 0 ? (
              <View style={{ gap: 4 }}>
                <T variant="label" muted>{t('exercises.repRecords')}</T>
                {reps.map(([r, g]) => (
                  <Row key={r}>
                    <T style={{ flex: 1 }}>{t('exercises.repsAt', { reps: r })}</T>
                    <T>{weightLabel(g, unit, locale)}</T>
                  </Row>
                ))}
              </View>
            ) : null}
          </>
        )}
      </Card>

      <Field
        label={t('exercises.personalNote')}
        placeholder={t('exercises.personalNoteHint')}
        defaultValue={note}
        multiline
        maxLength={1000}
        onEndEditing={(e) => setNote(ex.id, e.nativeEvent.text)}
      />

      {ex.description ? (
        <Card>
          <T variant="h3">{t('exercises.instructions')}</T>
          <T>{ex.description}</T>
        </Card>
      ) : null}

      {ex.kind === 'custom' ? (
        <Button
          title={ex.archivedAt ? t('exercises.restore') : t('exercises.archive')}
          variant={ex.archivedAt ? 'secondary' : 'danger'}
          onPress={() => {
            try {
              setArchived(ex.id, !ex.archivedAt);
            } catch (e) {
              const code = (e as { code?: string }).code;
              if (code) showToast(t(`errors.${code}`), 'error');
            }
          }}
        />
      ) : null}
    </Screen>
  );
}
