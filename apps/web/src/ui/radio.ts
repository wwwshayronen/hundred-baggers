import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { radioMove } from '../lib/sellCheck.ts';

/** Arrow keys move (and select) within a radio group, like native radios; Tab enters on the chosen one. */
export function onRadioKeys(e: ReactKeyboardEvent<HTMLElement>) {
  const radios = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
  const next = radioMove(e.key, radios.indexOf(document.activeElement as HTMLButtonElement), radios.length);
  if (next === null) return;
  e.preventDefault();
  radios[next]!.focus();
  radios[next]!.click();
}

/** Roving tab stop: the chosen radio, or the first one while nothing is chosen. */
export const tabStop = (chosen: string | null, id: string, first: boolean) => (chosen ? (chosen === id ? 0 : -1) : first ? 0 : -1);
