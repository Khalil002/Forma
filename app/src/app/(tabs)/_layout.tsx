import { Tabs } from 'expo-router/tabs';
import { CalendarDays, Dumbbell, History, ListChecks, User } from '../../ui/icons';
import { useTranslation } from 'react-i18next';
import { useColors } from '../../ui/theme';

export default function TabsLayout() {
  const c = useColors();
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border },
        headerStyle: { backgroundColor: c.surface },
        headerTintColor: c.text,
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.today'), tabBarIcon: ({ color, size }) => <CalendarDays color={color as string} size={size} /> }} />
      <Tabs.Screen name="programs" options={{ title: t('tabs.programs'), tabBarIcon: ({ color, size }) => <ListChecks color={color as string} size={size} /> }} />
      <Tabs.Screen name="history" options={{ title: t('tabs.history'), tabBarIcon: ({ color, size }) => <History color={color as string} size={size} /> }} />
      <Tabs.Screen name="exercises" options={{ title: t('tabs.exercises'), tabBarIcon: ({ color, size }) => <Dumbbell color={color as string} size={size} /> }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: ({ color, size }) => <User color={color as string} size={size} /> }} />
    </Tabs>
  );
}
