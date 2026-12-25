import { router } from 'expo-router';
import { Alert } from 'react-native';
import i18n from '../i18n';
import { getInProgress, startEmpty, startFromProgram, WorkoutInProgressError } from '../repo/workouts';
import { getProgramWorkoutNode } from '../repo/programs';
import { showToast } from './overlays';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;

function guard(start: () => string) {
  try {
    start();
    router.push('/workout/active');
  } catch (e) {
    if (e instanceof WorkoutInProgressError) {
      const w = getInProgress();
      Alert.alert(t('workout.inProgressTitle'), t('workout.inProgressBody', { name: w?.name ?? '' }), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('workout.goToWorkout'), onPress: () => router.push('/workout/active') },
      ]);
    } else throw e;
  }
}

export function startProgramWorkout(programWorkoutId: string) {
  const found = getProgramWorkoutNode(programWorkoutId);
  if (found && found.node.exercises.length === 0) {
    showToast(t('today.emptyProgramWorkout'), 'error');
    return;
  }
  guard(() => startFromProgram(programWorkoutId));
}

export function startEmptyWorkout() {
  guard(() => startEmpty(t('today.emptyName')));
}
