import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { getActiveProgramId, listPrograms, sequence } from '../../repo/programs';
import { Badge, Button, Card, Empty, Row, Screen, T } from '../../ui/components';
import { usePrefs, useScreenQuery } from '../../ui/hooks';

export default function Programs() {
  const { t } = usePrefs();
  const programs = useScreenQuery(listPrograms);
  const activeId = useScreenQuery(getActiveProgramId);
  return (
    <Screen>
      <Button title={t('programs.new')} icon={Plus} onPress={() => router.push('/program/new')} />
      {programs.length === 0 ? <Empty title={t('programs.empty')} hint={t('programs.emptyHint')} /> : null}
      {programs.map((p) => {
        const count = sequence(p.id).length;
        return (
          <Card key={p.id} onPress={() => router.push(`/program/${p.id}`)}>
            <Row>
              <T variant="h3" style={{ flex: 1 }}>{p.name}</T>
              {p.id === activeId ? <Badge label={t('programs.active')} tone="primary" /> : null}
            </Row>
            <T muted>{`${p.repeating ? t('programs.repeating') : t('programs.fixed')} · ${t('programs.workouts', { count })}`}</T>
          </Card>
        );
      })}
    </Screen>
  );
}
