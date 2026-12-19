import { Check, Search } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useDbQuery } from '../db/events';
import { EQUIPMENT, listExercises, MUSCLES, type Exercise } from '../repo/exercises';
import { Badge, Chip, T } from './components';
import { usePrefs } from './hooks';
import { radius, space, TOUCH, useColors } from './theme';

/** Searchable, filterable exercise list used by the library tab and the picker. */
export function ExerciseBrowser({ onPress, selected, archived, header }: {
  onPress: (e: Exercise) => void; selected?: Set<string>; archived?: boolean; header?: React.ReactNode;
}) {
  const c = useColors();
  const { t } = usePrefs();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<string | null>(null);
  const [equipment, setEquipment] = useState<string | null>(null);
  const items = useDbQuery(() => listExercises({ query, muscle, equipment, archived }), [query, muscle, equipment, archived]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ padding: space.lg, paddingBottom: space.sm, gap: space.sm }}>
        {header}
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, paddingHorizontal: space.md }}>
          <Search size={18} color={c.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('exercises.search')}
            placeholderTextColor={c.textMuted}
            accessibilityLabel={t('exercises.search')}
            style={{ flex: 1, minHeight: TOUCH, color: c.text, fontSize: 16, paddingHorizontal: space.sm }}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} keyboardShouldPersistTaps="handled">
          <Chip label={t('exercises.muscle') + ': ' + (muscle ? t(`muscle.${muscle}`) : t('common.all'))} selected={!!muscle} onPress={() => setMuscle(null)} />
          {MUSCLES.map((m) => <Chip key={m} label={t(`muscle.${m}`)} selected={muscle === m} onPress={() => setMuscle(muscle === m ? null : m)} />)}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} keyboardShouldPersistTaps="handled">
          <Chip label={t('exercises.equipment') + ': ' + (equipment ? t(`equipment.${equipment}`) : t('common.all'))} selected={!!equipment} onPress={() => setEquipment(null)} />
          {EQUIPMENT.map((m) => <Chip key={m} label={t(`equipment.${m}`)} selected={equipment === m} onPress={() => setEquipment(equipment === m ? null : m)} />)}
        </ScrollView>
      </View>
      <FlatList
        data={items}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 96 }}
        ListEmptyComponent={<T muted style={{ textAlign: 'center', padding: space.xl }}>{t('exercises.noResults')}</T>}
        renderItem={({ item }) => {
          const sel = selected?.has(item.id);
          return (
            <Pressable
              onPress={() => onPress(item)}
              accessibilityRole="button"
              accessibilityState={{ selected: sel }}
              style={({ pressed }) => ({
                minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm,
                borderBottomWidth: 0.5, borderBottomColor: c.border, opacity: pressed ? 0.7 : 1,
              })}
            >
              <View style={{ flex: 1 }}>
                <T numberOfLines={2}>{item.name}</T>
                <T variant="small" muted>{t(`muscle.${item.primaryMuscle}`, { defaultValue: item.primaryMuscle })} · {t(`equipment.${item.equipment}`, { defaultValue: item.equipment })}</T>
              </View>
              {item.kind === 'custom' ? <Badge label={t('exercises.custom')} tone="primary" /> : null}
              {sel ? (
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
                  <Check size={18} color={c.primaryText} />
                </View>
              ) : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}
