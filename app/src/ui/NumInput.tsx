import { useEffect, useRef, useState } from 'react';
import { TextInput, type StyleProp, type TextStyle } from 'react-native';
import { formatWeight, parseDecimal, toGrams, type LengthUnit, type WeightUnit } from '../domain';
import { radius, useColors } from './theme';

interface Props {
  value: number | null;
  format: (v: number) => string;
  /** Returns the parsed value, null for empty. */
  parse: (text: string) => number | null;
  onCommit: (v: number | null) => void;
  placeholder?: string;
  decimal?: boolean;
  style?: StyleProp<TextStyle>;
  label: string;
  highlight?: boolean;
}

/** A small numeric box that keeps what the user types and saves it when editing ends. */
export function NumInput({ value, format, parse, onCommit, placeholder, decimal, style, label, highlight }: Props) {
  const c = useColors();
  const focused = useRef(false);
  const [text, setText] = useState(value == null ? '' : format(value));
  useEffect(() => {
    if (!focused.current) setText(value == null ? '' : format(value));
  }, [value, format]);
  const commit = () => {
    focused.current = false;
    const v = parse(text);
    if (v !== value) onCommit(v);
    else setText(value == null ? '' : format(value));
  };
  return (
    <TextInput
      accessibilityLabel={label}
      value={text}
      onChangeText={setText}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={commit}
      onSubmitEditing={commit}
      selectTextOnFocus
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      returnKeyType="done"
      placeholder={placeholder}
      placeholderTextColor={c.textMuted}
      style={[{
        minHeight: 44, minWidth: 56, borderRadius: radius.sm, backgroundColor: highlight ? c.surface : c.surfaceAlt,
        color: c.text, fontSize: 16, textAlign: 'center', paddingHorizontal: 6, fontVariant: ['tabular-nums'],
      }, style]}
    />
  );
}

// ---- Converters between typed text and canonical units ----

export const intParse = (text: string): number | null => {
  const n = parseDecimal(text);
  return n == null ? null : Math.round(n);
};
export const intFormat = (v: number) => String(v);

export function weightConv(unit: WeightUnit, locale: string) {
  return {
    format: (g: number) => formatWeight(g, unit, locale),
    parse: (text: string) => {
      const n = parseDecimal(text);
      return n == null ? null : toGrams(n, unit);
    },
  };
}

const CM_PER_MI = 160934.4;
export function distanceConv(unit: LengthUnit, locale: string) {
  const per = unit === 'in' ? CM_PER_MI : 100000;
  return {
    label: unit === 'in' ? 'mi' : 'km',
    format: (cm: number) => (Math.round((cm / per) * 100) / 100).toLocaleString(locale, { maximumFractionDigits: 2, useGrouping: false }),
    parse: (text: string) => {
      const n = parseDecimal(text);
      return n == null ? null : Math.round(n * per);
    },
  };
}
