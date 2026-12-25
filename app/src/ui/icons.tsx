import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

type GlyphName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export interface IconProps {
  size?: number;
  color?: string;
}

function icon(name: GlyphName) {
  const Icon = ({ size = 24, color }: IconProps) => <MaterialCommunityIcons name={name} size={size} color={color} />;
  Icon.displayName = `Icon(${name})`;
  return Icon;
}

/** App icons (Material Design Icons, bundled with Expo). */
export const CalendarDays = icon('calendar-today');
export const Check = icon('check');
export const ChevronRight = icon('chevron-right');
export const Dumbbell = icon('dumbbell');
export const History = icon('history');
export const ListChecks = icon('format-list-checks');
export const Minus = icon('minus');
export const MoreVertical = icon('dots-vertical');
export const Pencil = icon('pencil');
export const Play = icon('play');
export const Plus = icon('plus');
export const Search = icon('magnify');
export const SkipForward = icon('skip-next');
export const Timer = icon('timer-outline');
export const Trash2 = icon('trash-can-outline');
export const Trophy = icon('trophy-outline');
export const User = icon('account');
export const X = icon('close');
