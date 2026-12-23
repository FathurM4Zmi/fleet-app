import { Alert, Platform } from 'react-native';

/**
 * One-shot information dialog. `react-native-web` ships a no-op `Alert`, so a
 * confirmation on web would silently do nothing — use the browser dialog there
 * instead.
 */
export function notify(title: string, message?: string): void {
  if (Platform.OS === 'web') {
    globalThis.alert?.(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

/** Confirmation dialog that also works on web (via `window.confirm`). */
export function confirmAction(
  title: string,
  message: string | undefined,
  confirmLabel: string,
  onConfirm: () => void,
): void {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(message ? `${title}\n\n${message}` : title)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Batal', style: 'cancel' },
    { text: confirmLabel, onPress: onConfirm },
  ]);
}
