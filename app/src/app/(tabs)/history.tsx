import { router } from 'expo-router';
import { SkipForward } from 'lucide-react-native';
import { FlatList, View } from 'react-native';
import { deleteSkippedEntry } from '../../repo/programs';
import { history } from '../../repo/workouts';
import { Badge, Card, Empty, Row, T } from '../../ui/components';
import { formatDate, formatDuration, formatVolume } from '../../ui/format';
import { usePrefs, useScreenQuery } from '../../ui/hooks';
import { confirm } from '../../ui/overlays';
import { space, useColors } from '../../ui/theme';

export default function HistoryTab() {
  const c = useColors();
  const { t, unit, locale } = usePrefs();
  const items = useScreenQuery(history);
  return (
    <FlatList
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={{ padding: space.lg, gap: space.sm }}
      data={items}
      keyExtractor={(i) => `${i.kind}:${i.id}`}
      ListEmptyComponent={<Empty title={t('history.empty')} hint={t('history.emptyHint')} />}
      renderItem={({ item }) =>
        item.kind === 'workout' ? (
          <Card onPress={() => router.push(`/workout/${item.id}`)}>
            <Row>
              <T variant="h3" style={{ flex: 1 }} numberOfLines={1}>{item.name}</T>
              {item.prCount > 0 ? <Badge label={`${item.prCount} ${t('workout.pr')}`} /> : null}
            </Row>
            <T variant="small" muted>{formatDate(item.at, locale)}{item.programName ? ` · ${item.programName}` : ''}</T>
            <T variant="small">{formatDuration(item.durationMs)} · {formatVolume(item.volumeG, unit, locale)}</T>
          </Card>
        ) : (
          <Card
            style={{ backgroundColor: c.surfaceAlt }}
            onPress={() =>
              confirm({
                title: t('history.skipped'), message: t('history.deleteSkipConfirm'), confirmLabel: t('common.remove'), cancelLabel: t('common.cancel'),
                destructive: true, onConfirm: () => deleteSkippedEntry(item.id),
              })
            }
          >
            <Row>
              <SkipForward size={16} color={c.textMuted} />
              <View style={{ flex: 1 }}>
                <T muted>{t('history.skipped')}: {item.name}</T>
                <T variant="small" muted>{formatDate(item.at, locale)} · {item.programName}</T>
              </View>
            </Row>
          </Card>
        )
      }
    />
  );
}
