import { Pressable } from 'react-native';
import type { SetType } from '../domain';
import { T } from './components';
import { usePrefs } from './hooks';
import { useColors } from './theme';

export const NEXT_SET_TYPE: Record<SetType, SetType> = { working: 'warm_up', warm_up: 'drop', drop: 'working' };

/** Working sets show their number; warm-up and drop sets show a letter. Tapping cycles the type. */
export function SetTypeTag({ type, index, onPress }: { type: SetType; index: number; onPress?: () => void }) {
  const c = useColors();
  const { t } = usePrefs();
  const text = type === 'warm_up' ? t('setType.short_warm_up') : type === 'drop' ? t('setType.short_drop') : String(index);
  const color = type === 'working' ? c.text : type === 'warm_up' ? c.record : c.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`${t('workout.setType')}: ${t(`setType.${type}`)}`}
      style={{ width: 36, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <T variant="h3" color={color}>{text}</T>
    </Pressable>
  );
}

