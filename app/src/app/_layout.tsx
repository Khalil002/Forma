import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, AppState, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { migrate } from '../db/client';
import { useDbQuery } from '../db/events';
import { initI18n, setLanguage } from '../i18n';
import { seedBuiltIns } from '../repo/exercises';
import { getPrefs } from '../repo/preferences';
import { runAutoFinish } from '../repo/workouts';
import { setupNotifications } from '../timer/restTimer';
import { SheetHost, ToastHost } from '../ui/overlays';
import { useColors } from '../ui/theme';

function boot() {
  migrate();
  seedBuiltIns();
  const prefs = getPrefs();
  initI18n(prefs.language);
  runAutoFinish(prefs.autoFinishHours);
}

export default function RootLayout() {
  const c = useColors();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Let the first frame paint before the one-time exercise import.
    const h = setTimeout(() => {
      boot();
      setReady(true);
    }, 0);
    return () => clearTimeout(h);
  }, []);
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
        <ActivityIndicator color={c.primary} size="large" />
      </View>
    );
  }
  return <App />;
}

function App() {
  const c = useColors();
  const { t } = useTranslation();
  const prefs = useDbQuery(getPrefs);

  useEffect(() => {
    setLanguage(prefs.language);
  }, [prefs.language]);

  useEffect(() => {
    setupNotifications({ title: t('rest.done'), body: t('rest.doneBody'), channel: t('rest.channel') }).catch(() => undefined);
  }, [t]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') runAutoFinish(getPrefs().autoFinishHours);
    });
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: c.surface },
          headerTintColor: c.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="exercise-picker" options={{ presentation: 'modal', title: t('programWorkout.addExercise') }} />
        <Stack.Screen name="workout/active" options={{ title: '' }} />
        <Stack.Screen name="workout/summary" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack>
      <ToastHost />
      <SheetHost cancelLabel={t('common.cancel')} />
    </SafeAreaProvider>
  );
}
