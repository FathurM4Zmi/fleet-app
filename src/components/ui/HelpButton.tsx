import { useState } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { colors } from '@/theme';
import { Sheet } from './Sheet';

export interface HelpButtonProps {
  /** Accessibility label for the icon button. */
  label: string;
  title?: string;
  message: string;
  icon?: IconName;
  color?: string;
  size?: number;
  hitSlop?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Icon-only button that opens a small help sheet. Used where a design has a
 * trailing icon action that has no backend flow yet, so the control still
 * gives feedback instead of being a dead tap target.
 */
export function HelpButton({
  label,
  title = 'Bantuan',
  message,
  icon = 'help',
  color = colors.secondary,
  size = 22,
  hitSlop = 8,
  style,
}: HelpButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={hitSlop}
        onPress={() => setOpen(true)}
        style={style}
      >
        <Icon name={icon} size={size} color={color} />
      </Pressable>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={title}
        description={message}
      >
        {null}
      </Sheet>
    </>
  );
}
