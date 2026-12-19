import * as Haptics from 'expo-haptics';
import { Check } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { applySideInput, type PrKind } from '../../domain';
import type { Exercise } from '../../repo/exercises';
import { removeSet, toggleDone, updateSet, type SetPatch, type WorkoutSet } from '../../repo/workouts';
import { startRest } from '../../timer/restTimer';
import { Badge, T } from '../components';
import { formatClock } from '../format';
import { usePrefs } from '../hooks';
import { distanceConv, intFormat, intParse, NumInput, weightConv } from '../NumInput';
import { showSheet, showToast } from '../overlays';
import { NEXT_SET_TYPE, SetTypeTag } from '../SetTypeTag';
import { radius, useColors } from '../theme';

export type SetRowMode = 'active' | 'edit';

interface Props {
  s: WorkoutSet;
  index: number;
  ex: Exercise;
  previous?: WorkoutSet;
  prs?: PrKind[];
  mode: SetRowMode;
  restS: number | null;
}

export function SetRow({ s, index, ex, previous, prs, mode, restS }: Props) {
  const c = useColors();
  const { t, unit, locale, prefs } = usePrefs();
  const w = useMemo(() => weightConv(unit, locale), [unit, locale]);
  const d = useMemo(() => distanceConv(prefs.lengthUnit, locale), [prefs.lengthUnit, locale]);
  const tt = ex.trackingType;
  const uni = ex.unilateral;

  const save = (patch: SetPatch) => {
    const errors = updateSet(s.id, patch);
    if (errors.length) showToast(t(`errors.${errors[0]}`), 'error');
  };
  const side = (field: 'reps' | 'duration', which: 'left' | 'right', v: number | null) => {
    const l = field === 'reps' ? s.repsLeft : s.durationLeftS;
    const r = field === 'reps' ? s.repsRight : s.durationRightS;
    const next = applySideInput({ left: l, right: r }, which, v);
    save(field === 'reps' ? { repsLeft: next.left, repsRight: next.right } : { durationLeftS: next.left, durationRightS: next.right });
  };

  const onToggle = () => {
    const r = toggleDone(s.id);
    if (r.errors.length) {
      showToast(t(`errors.${r.errors[0]}`), 'error');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      return;
    }
    if (!r.done) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    if (r.prs.length) {
      showToast(t('workout.prToast', { kinds: r.prs.map((k) => t(`pr.${k}`)).join(', ') }), 'record');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
    if (mode === 'active' && restS) startRest(s.workoutId, restS).catch(() => undefined);
  };

  const options = () =>
    showSheet(t('workout.setOptions'), [
      ...(['working', 'warm_up', 'drop'] as const).map((k) => ({ label: t(`setType.${k}`), selected: s.setType === k, onPress: () => save({ setType: k }) })),
      { label: `${t('workout.toFailure')}: ${s.toFailure ? t('common.on') : t('common.off')}`, onPress: () => save({ toFailure: !s.toFailure }) },
      {
        label: `${t('workout.rpe')}: ${s.rpe ?? '–'}`,
        onPress: () => showSheet(t('workout.rpe'), [
          { label: '–', selected: s.rpe == null, onPress: () => save({ rpe: null }) },
          ...[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((v) => ({ label: String(v), selected: s.rpe === v, onPress: () => save({ rpe: v }) })),
        ]),
      },
      { label: t('workout.removeSet'), destructive: true, onPress: () => removeSet(s.id) },
    ]);

  const prevText = previous ? describe(previous, ex, (g) => w.format(g), d.format) : '–';
  const repsPh = s.targetRepsMin != null ? (s.targetRepsMax && s.targetRepsMax !== s.targetRepsMin ? `${s.targetRepsMin}-${s.targetRepsMax}` : String(s.targetRepsMin)) : t('workout.reps');
  const hi = s.done;
  const flex = { flex: 1 };

  return (
    <Pressable onLongPress={options} delayLongPress={350}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, borderRadius: radius.sm, backgroundColor: s.done && mode === 'active' ? c.doneRow : 'transparent' }}>
        <SetTypeTag type={s.setType} index={index} onPress={() => save({ setType: NEXT_SET_TYPE[s.setType] })} />
        <T variant="small" muted style={{ width: 64 }} numberOfLines={2}>{prevText}</T>
        {tt === 'weight_reps' || tt === 'bodyweight_reps' ? (
          <NumInput label={unit} value={s.weightG} {...w} decimal highlight={hi} placeholder={tt === 'bodyweight_reps' ? `+${unit}` : unit} onCommit={(v) => save({ weightG: v })} style={flex} />
        ) : null}
        {(tt === 'weight_reps' || tt === 'bodyweight_reps') && !uni ? (
          <NumInput label={t('workout.reps')} value={s.reps} format={intFormat} parse={intParse} highlight={hi} placeholder={repsPh} onCommit={(v) => save({ reps: v })} style={flex} />
        ) : null}
        {(tt === 'weight_reps' || tt === 'bodyweight_reps') && uni ? (
          <>
            <NumInput label={`${t('workout.reps')} ${t('workout.left')}`} value={s.repsLeft} format={intFormat} parse={intParse} highlight={hi} placeholder={t('workout.left')} onCommit={(v) => side('reps', 'left', v)} style={flex} />
            <NumInput label={`${t('workout.reps')} ${t('workout.right')}`} value={s.repsRight} format={intFormat} parse={intParse} highlight={hi} placeholder={t('workout.right')} onCommit={(v) => side('reps', 'right', v)} style={flex} />
          </>
        ) : null}
        {tt === 'distance_duration' ? (
          <NumInput label={d.label} value={s.distanceCm} format={d.format} parse={d.parse} decimal highlight={hi} placeholder={d.label} onCommit={(v) => save({ distanceCm: v })} style={flex} />
        ) : null}
        {(tt === 'duration' && !uni) || tt === 'distance_duration' ? (
          <NumInput label={t('workout.time')} value={s.durationS} format={intFormat} parse={intParse} highlight={hi} placeholder={s.targetDurationS ? String(s.targetDurationS) : 's'} onCommit={(v) => save({ durationS: v })} style={flex} />
        ) : null}
        {tt === 'duration' && uni ? (
          <>
            <NumInput label={`${t('workout.time')} ${t('workout.left')}`} value={s.durationLeftS} format={intFormat} parse={intParse} highlight={hi} placeholder={`${t('workout.left')} s`} onCommit={(v) => side('duration', 'left', v)} style={flex} />
            <NumInput label={`${t('workout.time')} ${t('workout.right')}`} value={s.durationRightS} format={intFormat} parse={intParse} highlight={hi} placeholder={`${t('workout.right')} s`} onCommit={(v) => side('duration', 'right', v)} style={flex} />
          </>
        ) : null}
        {mode === 'active' ? (
          <Pressable
            onPress={onToggle}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: s.done }}
            accessibilityLabel={`${t('workout.set')} ${index}`}
            style={{ width: 44, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: s.done ? c.primary : c.surfaceAlt }}
          >
            <Check size={22} color={s.done ? c.primaryText : c.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {prs && prs.length ? (
        <View style={{ flexDirection: 'row', gap: 4, marginLeft: 42, marginBottom: 2 }}>
          {prs.map((k) => <Badge key={k} label={t(`pr.${k}`)} />)}
          {s.toFailure ? <Badge tone="muted" label={t('workout.toFailure')} /> : null}
        </View>
      ) : s.toFailure || s.rpe != null ? (
        <View style={{ flexDirection: 'row', gap: 4, marginLeft: 42, marginBottom: 2 }}>
          {s.toFailure ? <Badge tone="muted" label={t('workout.toFailure')} /> : null}
          {s.rpe != null ? <Badge tone="muted" label={`RPE ${s.rpe}`} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

function describe(p: WorkoutSet, ex: Exercise, wf: (g: number) => string, df: (cm: number) => string): string {
  switch (ex.trackingType) {
    case 'weight_reps':
    case 'bodyweight_reps': {
      const reps = ex.unilateral ? `${p.repsLeft ?? '–'}/${p.repsRight ?? '–'}` : `${p.reps ?? '–'}`;
      return p.weightG ? `${wf(p.weightG)}×${reps}` : `${reps}`;
    }
    case 'duration':
      return ex.unilateral ? `${p.durationLeftS ?? '–'}/${p.durationRightS ?? '–'}s` : formatClock(p.durationS ?? 0);
    case 'distance_duration':
      return `${p.distanceCm ? df(p.distanceCm) : '–'} · ${formatClock(p.durationS ?? 0)}`;
  }
}
