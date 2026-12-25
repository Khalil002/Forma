import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ChevronRight, MoreVertical, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useDbQuery } from '../../db/events';
import {
  activateProgram, addProgramWorkout, addWeek, deactivateProgram, deleteProgram, deleteProgramWorkout, deleteWeek, duplicateProgramWorkout,
  duplicateWeek, getActiveProgramId, getNextWorkout, getPosition, getProgramTree, moveProgramWorkout, updateProgram,
} from '../../repo/programs';
import { Badge, Button, Card, Divider, Field, IconButton, ListItem, Row, Screen, Segmented, T } from '../../ui/components';
import { usePrefs } from '../../ui/hooks';
import { confirm, showSheet } from '../../ui/overlays';
import { RestPicker } from '../../ui/RestPicker';
import { useColors } from '../../ui/theme';

export default function ProgramDetail() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = usePrefs();
  const tree = useDbQuery(() => getProgramTree(id), [id]);
  const activeId = useDbQuery(getActiveProgramId);
  const next = useDbQuery(getNextWorkout);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(tree?.name ?? '');

  if (!tree) return <Screen><T muted>…</T></Screen>;
  const isActive = activeId === tree.id;
  const label = (n: number) => t('programs.workoutLabel', { n });

  const activate = () => {
    if (getPosition(tree.id)) {
      showSheet(t('programs.restartAsk'), [
        { label: t('programs.continue'), onPress: () => activateProgram(tree.id) },
        { label: t('programs.restart'), onPress: () => activateProgram(tree.id, { restart: true }) },
      ]);
    } else activateProgram(tree.id);
  };

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: tree.name,
          headerRight: () => (
            <IconButton
              icon={Trash2}
              label={t('common.delete')}
              color={c.danger}
              onPress={() =>
                confirm({
                  title: t('common.delete'),
                  message: t('programs.deleteConfirm', { name: tree.name }),
                  confirmLabel: t('common.delete'),
                  cancelLabel: t('common.cancel'),
                  destructive: true,
                  onConfirm: () => {
                    deleteProgram(tree.id);
                    router.back();
                  },
                })
              }
            />
          ),
        }}
      />
      {tree.description ? <T muted>{tree.description}</T> : null}
      <Row>
        {isActive ? <Badge label={t('programs.active')} tone="primary" /> : null}
        <T muted>{tree.repeating ? t('programs.repeating') : t('programs.weeks', { count: tree.weeks.length })}</T>
      </Row>
      {isActive ? (
        <Button title={t('programs.deactivate')} variant="secondary" onPress={deactivateProgram} />
      ) : (
        <Button title={t('programs.activate')} onPress={activate} />
      )}

      <Card>
        <Row>
          <T variant="h3" style={{ flex: 1 }}>{t('programs.settings')}</T>
          <Button title={editing ? t('common.done') : t('common.edit')} variant="ghost" small onPress={() => {
            if (editing && name.trim()) updateProgram(tree.id, { name: name.trim() });
            setName(tree.name);
            setEditing(!editing);
          }} />
        </Row>
        {editing ? (
          <View style={{ gap: 12 }}>
            <Field label={t('programs.name')} defaultValue={tree.name} onChangeText={setName} maxLength={80} />
            <Field
              label={t('programs.description')}
              defaultValue={tree.description ?? ''}
              multiline
              maxLength={1000}
              onEndEditing={(e) => updateProgram(tree.id, { description: e.nativeEvent.text.trim() || null })}
            />
            <Segmented
              options={[{ value: 'repeating', label: t('programs.repeating') }, { value: 'fixed', label: t('programs.fixed') }]}
              value={tree.repeating ? 'repeating' : 'fixed'}
              onChange={(v) => updateProgram(tree.id, { repeating: v === 'repeating' })}
            />
          </View>
        ) : null}
        <T variant="label" muted>{t('programs.defaultRest')}</T>
        <RestPicker
          value={tree.defaultRestOn ? tree.defaultRestS : null}
          onChange={(v) => updateProgram(tree.id, { defaultRestOn: v != null, defaultRestS: v ?? tree.defaultRestS })}
        />
      </Card>

      {tree.weeks.map((w) => (
        <Card key={w.id}>
          <Row>
            <T variant="h3" style={{ flex: 1 }}>{t('programs.week', { n: w.position })}</T>
            <IconButton
              icon={MoreVertical}
              label={t('programs.week', { n: w.position })}
              onPress={() =>
                showSheet(t('programs.week', { n: w.position }), [
                  { label: t('programs.addWorkout'), onPress: () => addProgramWorkout(tree.id, w.id, label(w.workouts.length + 1)) },
                  { label: t('programs.duplicateWeek'), onPress: () => duplicateWeek(tree.id, w.id) },
                  ...(tree.weeks.length > 1
                    ? [{
                      label: t('programs.deleteWeek'), destructive: true, onPress: () =>
                        confirm({
                          title: t('programs.deleteWeek'), message: t('programs.deleteWeekConfirm', { n: w.position }),
                          confirmLabel: t('common.delete'), cancelLabel: t('common.cancel'), destructive: true,
                          onConfirm: () => deleteWeek(tree.id, w.id),
                        }),
                    }]
                    : []),
                ])
              }
            />
          </Row>
          {w.workouts.map((pw, i) => {
            const isNext = isActive && next?.next?.id === pw.id && !next.completed;
            return (
              <View key={pw.id}>
                {i > 0 ? <Divider /> : null}
                <ListItem
                  title={pw.name}
                  subtitle={pw.exercises.length ? pw.exercises.map((e) => e.exercise?.name).filter(Boolean).join(', ') : t('programWorkout.noExercises')}
                  onPress={() => router.push(`/program-workout/${pw.id}`)}
                  right={
                    <Row gap={0}>
                      {isNext ? <Badge label="▶" tone="primary" /> : null}
                      <IconButton
                        icon={MoreVertical}
                        label={pw.name}
                        onPress={() =>
                          showSheet(pw.name, [
                            ...(isActive ? [{ label: t('programs.startHere'), onPress: () => activateProgram(tree.id, { startProgramWorkoutId: pw.id }) }] : []),
                            { label: t('common.duplicate'), onPress: () => duplicateProgramWorkout(pw.id, t('programs.copySuffix')) },
                            { label: t('common.moveUp'), onPress: () => moveProgramWorkout(pw.id, -1) },
                            { label: t('common.moveDown'), onPress: () => moveProgramWorkout(pw.id, 1) },
                            {
                              label: t('common.delete'), destructive: true, onPress: () =>
                                confirm({
                                  title: t('common.delete'), message: t('programs.deleteWorkoutConfirm', { name: pw.name }),
                                  confirmLabel: t('common.delete'), cancelLabel: t('common.cancel'), destructive: true,
                                  onConfirm: () => deleteProgramWorkout(pw.id),
                                }),
                            },
                          ])
                        }
                      />
                      <ChevronRight size={18} color={c.textMuted} />
                    </Row>
                  }
                />
              </View>
            );
          })}
          <Button title={t('programs.addWorkout')} icon={Plus} variant="ghost" small onPress={() => addProgramWorkout(tree.id, w.id, label(w.workouts.length + 1))} />
        </Card>
      ))}
      {!tree.repeating ? <Button title={t('programs.addWeek')} icon={Plus} variant="secondary" onPress={() => addWeek(tree.id, label)} /> : null}
    </Screen>
  );
}
