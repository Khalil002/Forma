import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, TOUCH, useColors } from './theme';

// ---- Toast ----

type Toast = { id: number; text: string; tone: 'info' | 'record' | 'error' };
let toastListener: ((t: Toast) => void) | null = null;
let seq = 0;

export function showToast(text: string, tone: Toast['tone'] = 'info') {
  toastListener?.({ id: ++seq, text, tone });
}

export function ToastHost() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  useEffect(() => {
    toastListener = setToast;
    return () => {
      toastListener = null;
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const h = setTimeout(() => setToast((cur) => (cur?.id === toast.id ? null : cur)), 2800);
    return () => clearTimeout(h);
  }, [toast]);
  if (!toast) return null;
  const bg = toast.tone === 'record' ? c.record : toast.tone === 'error' ? c.danger : c.text;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: insets.bottom + 72, alignItems: 'center' }}>
      <View accessibilityLiveRegion="polite" style={{ backgroundColor: bg, borderRadius: radius.md, paddingHorizontal: space.lg, paddingVertical: space.md }}>
        <Text style={{ color: c.bg, fontSize: 15, fontWeight: '600' }}>{toast.text}</Text>
      </View>
    </View>
  );
}

// ---- Action sheet ----

export interface SheetOption {
  label: string;
  onPress: () => void;
  destructive?: boolean;
  selected?: boolean;
}
type Sheet = { title?: string; options: SheetOption[] };
let sheetListener: ((s: Sheet | null) => void) | null = null;

export function showSheet(title: string | undefined, options: SheetOption[]) {
  sheetListener?.({ title, options });
}

export function SheetHost({ cancelLabel }: { cancelLabel: string }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  useEffect(() => {
    sheetListener = setSheet;
    return () => {
      sheetListener = null;
    };
  }, []);
  return (
    <Modal visible={!!sheet} transparent animationType="fade" onRequestClose={() => setSheet(null)}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }} onPress={() => setSheet(null)}>
        <Pressable style={{ backgroundColor: c.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingBottom: insets.bottom + space.sm, paddingTop: space.sm }}>
          {sheet?.title ? <Text style={{ color: c.textMuted, fontSize: 13, paddingHorizontal: space.lg, paddingVertical: space.sm }}>{sheet.title}</Text> : null}
          {sheet?.options.map((o) => (
            <Pressable
              key={o.label}
              accessibilityRole="button"
              onPress={() => {
                setSheet(null);
                o.onPress();
              }}
              style={({ pressed }) => ({ minHeight: TOUCH + 4, justifyContent: 'center', paddingHorizontal: space.lg, backgroundColor: pressed ? c.surfaceAlt : 'transparent' })}
            >
              <Text style={{ fontSize: 16, color: o.destructive ? c.danger : o.selected ? c.primary : c.text, fontWeight: o.selected ? '700' : '400' }}>{o.label}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => setSheet(null)} style={{ minHeight: TOUCH + 4, justifyContent: 'center', paddingHorizontal: space.lg }} accessibilityRole="button">
            <Text style={{ fontSize: 16, color: c.textMuted }}>{cancelLabel}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ---- Confirm ----

export function confirm(opts: { title: string; message?: string; confirmLabel: string; cancelLabel: string; destructive?: boolean; onConfirm: () => void }) {
  Alert.alert(opts.title, opts.message, [
    { text: opts.cancelLabel, style: 'cancel' },
    { text: opts.confirmLabel, style: opts.destructive ? 'destructive' : 'default', onPress: opts.onConfirm },
  ]);
}
