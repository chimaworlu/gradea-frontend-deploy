import {
  GENERAL_FADE_MS,
  GENERAL_HIGHLIGHT_MS,
  GENERAL_LOCKED_MS,
  GENERAL_POINTER_MS,
  GENERAL_PRESS_MS,
} from "../config";

/**
 * The end of both "What Free shows" demos (G2 and G3), as plain data: the pointer moves to a
 * locked row, clicks it, waits, goes back to the open row and clicks that.
 */

/** The open row (the lowest) and the locked one the pointer clicks, by place in the list. */
export const FREE_OPEN = 0;
export const FREE_LOCKED = 1;
/** Where the pointer comes in from. */
const POINTER_FROM = 3;

export interface FreePointer {
  shown: boolean;
  row: number;
  pressed: boolean;
}

/** AutoFix is highlighted once at this moment, and the pointer follows. */
export function lockedClickSchedule(highlightAt: number, pointerAt?: number) {
  const pointer = pointerAt ?? highlightAt + GENERAL_HIGHLIGHT_MS + GENERAL_FADE_MS;
  const lockedClick = pointer + GENERAL_POINTER_MS;
  const back = lockedClick + GENERAL_LOCKED_MS;
  const openClick = back + GENERAL_POINTER_MS;
  return {
    highlightAt,
    pointer,
    lockedClick,
    back,
    openClick,
    end: openClick + GENERAL_PRESS_MS * 2,
  };
}

export function lockedClickFrame(ms: number, at: ReturnType<typeof lockedClickSchedule>) {
  const pressing = (from: number) => ms >= from && ms < from + GENERAL_PRESS_MS;
  let row = POINTER_FROM;
  if (ms >= at.pointer) row = FREE_LOCKED;
  if (ms >= at.back) row = FREE_OPEN;
  const pointer: FreePointer = {
    shown: ms >= at.pointer && ms < at.end,
    row,
    pressed: pressing(at.lockedClick) || pressing(at.openClick),
  };
  return {
    highlight: ms >= at.highlightAt && ms < at.highlightAt + GENERAL_HIGHLIGHT_MS,
    open: ms >= at.lockedClick && ms < at.openClick ? FREE_LOCKED : FREE_OPEN,
    pointer,
  };
}
