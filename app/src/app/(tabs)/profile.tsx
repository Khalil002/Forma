import { View } from 'react-native';
import { updatePrefs } from '../../repo/preferences';
import { history } from '../../repo/workouts';
import { Card, Chip, Row, Screen, Segmented, Stat, T } from '../../ui/components';
import { usePrefs, useScreenQuery } from '../../ui/hooks';

const AUTO_FINISH = [null, 2, 4, 6, 12, 24] as const;

function startOfWeek(): number {
  const d = new Date();
  const day = (d.getDay() + 6) % 7; // Monday first
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d.getTime();
}

export default function Profile() {
  const { prefs, t } = usePrefs();
  const stats = useScreenQuery(() => {
    const ws = history().filter((h) => h.kind === 'workout');
    const since = startOfWeek();
    return { total: ws.length, week: ws.filter((w) => w.at >= since).length };
  });
  return (
    <Screen>
      <Card>
        <T variant="h3">{t('profile.stats')}</T>
        <Row>
          <Stat label={t('profile.workouts')} value={String(stats.total)} />
          <Stat label={t('profile.thisWeek')} value={String(stats.week)} />
        </Row>
      </Card>
      <View style={{ gap: 8 }}>
        <T variant="label" muted>{t('profile.units')}</T>
        <Segmented
          options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]}
          value={prefs.weightUnit}
          onChange={(v) => updatePrefs({ weightUnit: v })}
        />
      </View>
      <View style={{ gap: 8 }}>
        <T variant="label" muted>{t('profile.length')}</T>
        <Segmented
          options={[{ value: 'cm', label: 'cm / km' }, { value: 'in', label: 'in / mi' }]}
          value={prefs.lengthUnit}
          onChange={(v) => updatePrefs({ lengthUnit: v })}
        />
      </View>
      <View style={{ gap: 8 }}>
        <T variant="label" muted>{t('profile.language')}</T>
        <Segmented
          options={[{ value: 'en', label: 'English' }, { value: 'es', label: 'Español' }]}
          value={prefs.language}
          onChange={(v) => updatePrefs({ language: v })}
        />
      </View>
      <View style={{ gap: 8 }}>
        <T variant="label" muted>{t('profile.autoFinish')}</T>
        <Row style={{ flexWrap: 'wrap' }}>
          {AUTO_FINISH.map((h) => (
            <Chip
              key={String(h)}
              label={h == null ? t('common.off') : t('profile.hours', { count: h })}
              selected={prefs.autoFinishHours === h}
              onPress={() => updatePrefs({ autoFinishHours: h })}
            />
          ))}
        </Row>
        <T variant="small" muted>{t('profile.autoFinishHint')}</T>
      </View>
      <Card>
        <T variant="h3">{t('profile.about')}</T>
        <T muted>{t('profile.aboutBody')}</T>
      </Card>
    </Screen>
  );
}
