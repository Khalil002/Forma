import { useState } from 'react';
import { updatePrefs } from '../repo/preferences';
import { Button, Card, T } from './components';
import { usePrefs } from './hooks';
import { useColors } from './theme';

/** Shown the first time a program is created; afterwards available from a "Show guide" button. */
export function ProgramGuide() {
  const c = useColors();
  const { prefs, t } = usePrefs();
  const [open, setOpen] = useState(!prefs.programGuideSeen);
  if (!open) return <Button title={t('programs.showGuide')} variant="ghost" small onPress={() => setOpen(true)} />;
  return (
    <Card style={{ backgroundColor: c.primarySoft }}>
      <T variant="h3">{t('programs.guideTitle')}</T>
      <T>1. {t('programs.guide1')}</T>
      <T>2. {t('programs.guide2')}</T>
      <T>3. {t('programs.guide3')}</T>
      <Button
        title={t('programs.guideOk')}
        small
        onPress={() => {
          setOpen(false);
          if (!prefs.programGuideSeen) updatePrefs({ programGuideSeen: true });
        }}
      />
    </Card>
  );
}
