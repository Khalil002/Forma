import { router, Stack } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cancelPicker, completePicker, pickerMode } from '../state/picker';
import { Button } from '../ui/components';
import { ExerciseBrowser } from '../ui/ExerciseBrowser';
import { usePrefs } from '../ui/hooks';
import { space } from '../ui/theme';

export default function ExercisePicker() {
  const { t } = usePrefs();
  const insets = useSafeAreaInsets();
  const { single } = pickerMode();
  const [selected, setSelected] = useState<string[]>([]);
  const done = useRef(false);
  useEffect(() => () => {
    if (!done.current) cancelPicker();
  }, []);
  const finish = (ids: string[]) => {
    done.current = true;
    router.back();
    completePicker(ids);
  };
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: single ? t('workout.replace') : t('programWorkout.addExercise') }} />
      <ExerciseBrowser
        selected={new Set(selected)}
        header={<Button title={t('exercises.create')} icon={Plus} variant="ghost" small onPress={() => router.push('/exercise/edit')} />}
        onPress={(e) => {
          if (single) finish([e.id]);
          else setSelected((cur) => (cur.includes(e.id) ? cur.filter((x) => x !== e.id) : [...cur, e.id]));
        }}
      />
      {!single && selected.length > 0 ? (
        <View style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: insets.bottom + space.lg }}>
          <Button title={t('exercises.select', { count: selected.length })} onPress={() => finish(selected)} />
        </View>
      ) : null}
    </View>
  );
}
