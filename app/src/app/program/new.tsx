import { router, Stack } from 'expo-router';
import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { createProgram } from '../../repo/programs';
import { Button, Field, IconButton, Row, Screen, Segmented, T } from '../../ui/components';
import { usePrefs } from '../../ui/hooks';
import { ProgramGuide } from '../../ui/ProgramGuide';
import { RestPicker } from '../../ui/RestPicker';

export default function NewProgram() {
  const { t } = usePrefs();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<'repeating' | 'fixed'>('repeating');
  const [weeks, setWeeks] = useState(4);
  const [rest, setRest] = useState<number | null>(120);
  return (
    <Screen>
      <Stack.Screen options={{ title: t('programs.new') }} />
      <ProgramGuide />
      <Field label={t('programs.name')} value={name} onChangeText={setName} maxLength={80} placeholder="Push Pull Legs" />
      <Field label={t('programs.description')} value={description} onChangeText={setDescription} multiline maxLength={1000} />
      <View style={{ gap: 8 }}>
        <T variant="label" muted>{t('programs.type')}</T>
        <Segmented
          options={[{ value: 'repeating', label: t('programs.repeating') }, { value: 'fixed', label: t('programs.fixed') }]}
          value={kind}
          onChange={setKind}
        />
        <T variant="small" muted>{kind === 'repeating' ? t('programs.repeatingHint') : t('programs.fixedHint')}</T>
      </View>
      {kind === 'fixed' ? (
        <View style={{ gap: 8 }}>
          <T variant="label" muted>{t('programs.weeksCount')}</T>
          <Row>
            <IconButton icon={Minus} label="-" onPress={() => setWeeks((w) => Math.max(1, w - 1))} />
            <T variant="h3" style={{ minWidth: 40, textAlign: 'center' }}>{weeks}</T>
            <IconButton icon={Plus} label="+" onPress={() => setWeeks((w) => Math.min(52, w + 1))} />
          </Row>
        </View>
      ) : null}
      <View style={{ gap: 8 }}>
        <T variant="label" muted>{t('programs.defaultRest')}</T>
        <RestPicker value={rest} onChange={setRest} />
      </View>
      <Button
        title={t('programs.create')}
        disabled={name.trim().length === 0}
        onPress={() => {
          const id = createProgram(
            { name, description: description.trim() || undefined, repeating: kind === 'repeating', weeks, defaultRestOn: rest != null, defaultRestS: rest },
            (n) => t('programs.workoutLabel', { n }),
          );
          router.replace(`/program/${id}`);
        }}
      />
    </Screen>
  );
}
