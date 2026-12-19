import { randomUUID } from 'expo-crypto';

/** IDs are created on the device and never change (BR-SYNC-01). */
export const newId = (): string => randomUUID();

/** Lower-case name without diacritics, used for search and name uniqueness (BR-EX-05). */
export function searchKey(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}
