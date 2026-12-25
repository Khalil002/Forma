import { View } from 'react-native';
import { Chip } from './components';
import { usePrefs } from './hooks';

export const REST_OPTIONS = [30, 60, 90, 120, 150, 180, 240, 300];

export const restLabel = (s: number) => (s % 60 === 0 ? `${s / 60}:00` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);

/** Chips for a rest time; `null` means off (or "program default" when `nullLabel` says so). */
export function RestPicker({ value, onChange, nullLabel }: { value: number | null; onChange: (v: number | null) => void; nullLabel?: string }) {
  const { t } = usePrefs();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <Chip label={nullLabel ?? t('common.off')} selected={value == null} onPress={() => onChange(null)} />
      {REST_OPTIONS.map((s) => (
        <Chip key={s} label={restLabel(s)} selected={value === s} onPress={() => onChange(s)} />
      ))}
    </View>
  );
}
