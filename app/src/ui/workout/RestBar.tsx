import { Timer } from 'lucide-react-native';
import { View } from 'react-native';
import { adjustRest, stopRest, useRestTimer } from '../../timer/restTimer';
import { Button, Row, T } from '../components';
import { formatClock } from '../format';
import { usePrefs } from '../hooks';
import { radius, space, useColors } from '../theme';

export function RestBar() {
  const c = useColors();
  const { t } = usePrefs();
  const timer = useRestTimer();
  if (!timer || timer.remainingS <= 0) return null;
  const pct = Math.min(1, timer.remainingS / Math.max(1, timer.durationS));
  return (
    <View style={{ backgroundColor: c.primarySoft, borderRadius: radius.md, padding: space.sm, gap: 6 }} accessibilityLiveRegion="polite">
      <Row>
        <Timer size={20} color={c.primary} />
        <T variant="h2" color={c.primary} style={{ flex: 1, fontVariant: ['tabular-nums'] }}>{formatClock(timer.remainingS)}</T>
        <Button title="−15" small variant="ghost" onPress={() => adjustRest(-15)} />
        <Button title="+15" small variant="ghost" onPress={() => adjustRest(15)} />
        <Button title={t('rest.skip')} small onPress={() => stopRest()} />
      </Row>
      <View style={{ height: 4, backgroundColor: c.surface, borderRadius: 2 }}>
        <View style={{ height: 4, width: `${pct * 100}%`, backgroundColor: c.primary, borderRadius: 2 }} />
      </View>
    </View>
  );
}
