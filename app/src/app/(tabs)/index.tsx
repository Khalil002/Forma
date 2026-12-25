import { Redirect, router } from 'expo-router';
import { Play, Plus, SkipForward, X } from 'lucide-react-native';
import { View } from 'react-native';
import { activateProgram, getNextWorkout, skipProgramWorkout } from '../../repo/programs';
import { dismissNotice, getInProgress, history, listNotices } from '../../repo/workouts';
import { startEmptyWorkout, startProgramWorkout } from '../../ui/actions';
import { Badge, Button, Card, IconButton, ListItem, Row, Screen, T } from '../../ui/components';
import { formatDate, formatDuration, formatVolume } from '../../ui/format';
import { usePrefs, useScreenQuery } from '../../ui/hooks';
import { confirm } from '../../ui/overlays';
import { useColors } from '../../ui/theme';

export default function Today() {
  const c = useColors();
  const { prefs, t, locale, unit } = usePrefs();
  const inProgress = useScreenQuery(getInProgress);
  const next = useScreenQuery(getNextWorkout);
  const notices = useScreenQuery(listNotices);
  const recent = useScreenQuery(() => history().filter((h) => h.kind === 'workout').slice(0, 3));

  if (!prefs.onboarded) return <Redirect href="/onboarding" />;

  return (
    <Screen>
      {notices.map((n) => {
        const payload = JSON.parse(n.payload) as { name?: string };
        return (
          <Card key={n.id} style={{ backgroundColor: c.primarySoft }}>
            <Row>
              <T style={{ flex: 1 }}>{t(n.kind === 'auto_finished' ? 'today.autoFinished' : 'today.autoDiscarded', { name: payload.name ?? '' })}</T>
              <IconButton icon={X} label={t('common.close')} onPress={() => dismissNotice(n.id)} />
            </Row>
          </Card>
        );
      })}

      {inProgress ? (
        <Card onPress={() => router.push('/workout/active')} style={{ borderColor: c.primary, borderWidth: 1 }}>
          <T variant="label" color={c.primary}>{t('today.resume')}</T>
          <T variant="h2">{inProgress.name}</T>
          <Button title={t('today.resumeAction')} icon={Play} onPress={() => router.push('/workout/active')} />
        </Card>
      ) : null}

      {next ? (
        <Card>
          <T variant="label" muted>{t('today.next', { program: next.program.name })}</T>
          {next.completed || !next.next ? (
            <>
              <T variant="h2">{t('today.completed', { program: next.program.name })}</T>
              <Button title={t('today.restart')} variant="secondary" onPress={() => activateProgram(next.program.id, { restart: true })} />
            </>
          ) : (
            <>
              <T variant="h2">{next.next.name}</T>
              <T muted>{t('today.position', { index: next.next.index, total: next.next.total, week: next.next.weekPosition })}</T>
              {!inProgress ? (
                <Row>
                  <Button title={t('today.start')} icon={Play} onPress={() => startProgramWorkout(next.next!.id)} style={{ flex: 1 }} />
                  <Button
                    title={t('today.skip')}
                    icon={SkipForward}
                    variant="ghost"
                    onPress={() =>
                      confirm({
                        title: t('today.skip'),
                        message: t('today.skipConfirm', { name: next.next!.name }),
                        confirmLabel: t('today.skip'),
                        cancelLabel: t('common.cancel'),
                        onConfirm: () => skipProgramWorkout(next.next!.id),
                      })
                    }
                  />
                </Row>
              ) : null}
            </>
          )}
        </Card>
      ) : (
        <Card>
          <T variant="h3">{t('today.noProgram')}</T>
          <T muted>{t('today.noProgramHint')}</T>
          <Button title={t('today.choose')} variant="secondary" onPress={() => router.push('/programs')} />
        </Card>
      )}

      {!inProgress ? <Button title={t('today.empty')} icon={Plus} variant="ghost" onPress={startEmptyWorkout} /> : null}

      {recent.length > 0 ? (
        <View style={{ gap: 4 }}>
          <T variant="label" muted>{t('today.recent')}</T>
          {recent.map((h) =>
            h.kind === 'workout' ? (
              <ListItem
                key={h.id}
                title={h.name}
                subtitle={`${formatDate(h.at, locale)} · ${formatDuration(h.durationMs)} · ${formatVolume(h.volumeG, unit, locale)}`}
                right={h.prCount > 0 ? <Badge label={`${h.prCount} ${t('workout.pr')}`} /> : undefined}
                onPress={() => router.push(`/workout/${h.id}`)}
              />
            ) : null,
          )}
        </View>
      ) : null}
    </Screen>
  );
}
