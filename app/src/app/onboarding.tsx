import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Language, WeightUnit } from '../domain';
import { setLanguage } from '../i18n';
import { updatePrefs } from '../repo/preferences';
import { Button, Segmented, T } from '../ui/components';
import { usePrefs } from '../ui/hooks';
import { space, useColors } from '../ui/theme';

export default function Onboarding() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { prefs, t } = usePrefs();
  const [unit, setUnit] = useState<WeightUnit>(prefs.weightUnit);
  const [lang, setLang] = useState<Language>(prefs.language);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, padding: space.xl, paddingTop: insets.top + 64, paddingBottom: insets.bottom + space.xl, gap: space.xl }}>
      <View style={{ gap: space.sm }}>
        <T variant="title" color={c.primary}>Forma</T>
        <T variant="h2">{t('onboarding.title')}</T>
        <T muted>{t('onboarding.subtitle')}</T>
      </View>
      <View style={{ gap: space.sm }}>
        <T variant="label" muted>{t('onboarding.units')}</T>
        <Segmented options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} value={unit} onChange={setUnit} />
      </View>
      <View style={{ gap: space.sm }}>
        <T variant="label" muted>{t('onboarding.language')}</T>
        <Segmented
          options={[{ value: 'en', label: 'English' }, { value: 'es', label: 'Español' }]}
          value={lang}
          onChange={(v) => {
            setLang(v);
            setLanguage(v);
          }}
        />
      </View>
      <View style={{ flex: 1 }} />
      <Button
        title={t('onboarding.start')}
        onPress={() => {
          updatePrefs({ weightUnit: unit, lengthUnit: unit === 'lb' ? 'in' : 'cm', language: lang, onboarded: true });
          router.replace('/');
        }}
      />
    </View>
  );
}
