import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';

export type IconName = ComponentProps<typeof MaterialIcons>['name'];

type IconProps = {
  /** Material icon name. Stitch's Material Symbols `photo_camera` is `photo-camera` here. */
  name: IconName;
  size?: number;
  color: string;
};

/** Decorative icon. The button around it carries the accessibility label. */
export function Icon({ name, size = 24, color }: IconProps) {
  return (
    <MaterialIcons
      name={name}
      size={size}
      color={color}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    />
  );
}
