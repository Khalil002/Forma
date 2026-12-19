import type { ComponentType, ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { radius, space, TOUCH, useColors } from './theme';

type IconType = ComponentType<{ size?: number; color?: string }>;

export function Screen({ children, scroll = true, padded = true }: { children: ReactNode; scroll?: boolean; padded?: boolean }) {
  const c = useColors();
  const style = { padding: padded ? space.lg : 0, gap: space.md, paddingBottom: 48 };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: c.bg }, style]}>{children}</View>;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={style} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function T({ children, variant = 'body', muted, color, style, numberOfLines }: {
  children: ReactNode; variant?: 'title' | 'h2' | 'h3' | 'body' | 'small' | 'label'; muted?: boolean; color?: string;
  style?: StyleProp<TextStyle>; numberOfLines?: number;
}) {
  const c = useColors();
  return (
    <Text numberOfLines={numberOfLines} style={[styles[variant], { color: color ?? (muted ? c.textMuted : c.text) }, style]}>
      {children}
    </Text>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const c = useColors();
  const base = [{ backgroundColor: c.surface, borderColor: c.border, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.lg, gap: space.sm }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.85 }]} accessibilityRole="button">
      {children}
    </Pressable>
  );
}

export function Button({ title, onPress, variant = 'primary', icon: Icon, disabled, loading, style, small }: {
  title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: IconType; disabled?: boolean;
  loading?: boolean; style?: StyleProp<ViewStyle>; small?: boolean;
}) {
  const c = useColors();
  const bg = variant === 'primary' ? c.primary : variant === 'secondary' ? c.primarySoft : 'transparent';
  const fg = variant === 'primary' ? c.primaryText : variant === 'danger' ? c.danger : c.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        {
          minHeight: small ? 40 : TOUCH, borderRadius: radius.md, backgroundColor: bg, paddingHorizontal: space.lg,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : Icon ? <Icon size={18} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: small ? 14 : 16, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ icon: Icon, onPress, label, color, size = 22 }: { icon: IconType; onPress: () => void; label: string; color?: string; size?: number }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: TOUCH / 2, opacity: pressed ? 0.6 : 1 })}
    >
      <Icon size={size} color={color ?? c.text} />
    </Pressable>
  );
}

export function Row({ children, style, gap = space.sm }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={{
        minHeight: 36, paddingHorizontal: space.md, borderRadius: 18, justifyContent: 'center',
        backgroundColor: selected ? c.primary : c.surfaceAlt,
      }}
    >
      <Text style={{ color: selected ? c.primaryText : c.text, fontSize: 14, fontWeight: selected ? '600' : '400' }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<V extends string>({ options, value, onChange }: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 3 }}>
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: sel }}
            style={{ flex: 1, minHeight: 42, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? c.surface : 'transparent' }}
          >
            <Text style={{ color: sel ? c.primary : c.textMuted, fontWeight: sel ? '700' : '500' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      {label ? <T variant="label" muted>{label}</T> : null}
      <TextInput
        placeholderTextColor={c.textMuted}
        {...props}
        style={[{
          minHeight: TOUCH, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
          paddingHorizontal: space.md, color: c.text, fontSize: 16,
        }, props.multiline && { paddingTop: space.md, minHeight: 88, textAlignVertical: 'top' }, style]}
      />
    </View>
  );
}

export function ListItem({ title, subtitle, onPress, right, left }: { title: string; subtitle?: string; onPress?: () => void; right?: ReactNode; left?: ReactNode }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, opacity: pressed ? 0.7 : 1 })}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      {left}
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 16 }} numberOfLines={2}>{title}</Text>
        {subtitle ? <Text style={{ color: c.textMuted, fontSize: 13 }} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

export function Divider() {
  const c = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />;
}

export function Empty({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48, gap: space.sm }}>
      <T variant="h3">{title}</T>
      {hint ? <T muted style={{ textAlign: 'center' }}>{hint}</T> : null}
      {children}
    </View>
  );
}

export function Badge({ label, tone = 'record' }: { label: string; tone?: 'record' | 'primary' | 'muted' }) {
  const c = useColors();
  const bg = tone === 'record' ? c.recordSoft : tone === 'primary' ? c.primarySoft : c.surfaceAlt;
  const fg = tone === 'record' ? c.record : tone === 'primary' ? c.primary : c.textMuted;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <T variant="small" muted>{label}</T>
      <T variant="h3">{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '700' },
  h2: { fontSize: 22, fontWeight: '700' },
  h3: { fontSize: 18, fontWeight: '600' },
  body: { fontSize: 16 },
  small: { fontSize: 13 },
  label: { fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
});
