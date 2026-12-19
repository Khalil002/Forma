import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Button, Row } from '../../ui/components';
import { ExerciseBrowser } from '../../ui/ExerciseBrowser';
import { usePrefs } from '../../ui/hooks';

export default function Exercises() {
  const { t } = usePrefs();
  const [archived, setArchived] = useState(false);
  return (
    <ExerciseBrowser
      archived={archived}
      onPress={(e) => router.push(`/exercise/${e.id}`)}
      header={
        <Row>
          <Button title={t('exercises.create')} icon={Plus} small onPress={() => router.push('/exercise/edit')} style={{ flex: 1 }} />
          <Button title={archived ? t('exercises.title') : t('exercises.showArchived')} variant="ghost" small onPress={() => setArchived(!archived)} />
        </Row>
      }
    />
  );
}
