import type { ReactNode, SVGProps } from 'react';
import type { ItemKind } from '../../game/types';

// Small inline SVG icon set for the HUD. Inline (rather than an icon font or
// an extra dependency) so icons inherit `currentColor` and scale crisply at
// any size alongside the pixel-art map.

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 16, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const HeartIcon = (p: IconProps) => (
  <Icon {...p}>
    <path
      fill="currentColor"
      stroke="none"
      d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.1 4.4 2.5h2c.8-1.4 2.3-2.5 4.4-2.5 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z"
    />
  </Icon>
);

export const StarIcon = (p: IconProps) => (
  <Icon {...p}>
    <path
      fill="currentColor"
      stroke="none"
      d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z"
    />
  </Icon>
);

export const SwordIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
    <path d="M13 19l6-6" />
    <path d="M16 16l4 4" />
    <path d="M19 21l2-2" />
  </Icon>
);

export const ShieldIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </Icon>
);

export const StairsIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 20h5v-5h5v-5h5V5h3" />
  </Icon>
);

export const HourglassIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 2h12M6 22h12" />
    <path d="M7 2v4l5 6-5 6v4M17 2v4l-5 6 5 6v4" />
  </Icon>
);

export const PotionIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9 2h6M10 2v6L5 17a3 3 0 0 0 2.6 5h8.8A3 3 0 0 0 19 17l-5-9V2" />
    <path d="M7.5 15h9" />
  </Icon>
);

export const ScrollIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 21h11a2 2 0 0 0 2-2v-1H10v1a2 2 0 0 1-4 0V5a2 2 0 0 0-2-2" />
    <path d="M19 18V5a2 2 0 0 0-2-2H4a2 2 0 0 1 2 2" />
    <path d="M10 8h6M10 12h6" />
  </Icon>
);

export const ArmorIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 3L3 6v5l3 1v9h12v-9l3-1V6l-5-3c0 2-1.8 3-4 3S8 5 8 3z" />
  </Icon>
);

export const ItemKindIcon = ({ kind, ...p }: IconProps & { kind: ItemKind }) => {
  switch (kind) {
    case 'weapon':
      return <SwordIcon {...p} />;
    case 'armor':
      return <ArmorIcon {...p} />;
    case 'potion':
      return <PotionIcon {...p} />;
    case 'scroll':
      return <ScrollIcon {...p} />;
  }
};
