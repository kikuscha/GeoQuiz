/**
 * Lightweight haptic feedback wrapper using navigator.vibrate().
 * Gracefully no-ops on browsers/devices without vibration support or when disabled in Settings.
 */

let hapticsEnabled = true;

export function setHapticsEnabled(enabled) {
  hapticsEnabled = Boolean(enabled);
}

function pulse(pattern) {
  if (!hapticsEnabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore restricted environments
  }
}

export const haptics = {
  tap: () => pulse(10),
  pair: () => pulse(18),
  correct: () => pulse([14, 32, 20]),
  wrong: () => pulse([45, 28, 45]),
  record: () => pulse([18, 36, 18, 36, 48]),
};
