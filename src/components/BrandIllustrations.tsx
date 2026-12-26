import {
  Anchor,
  Compass,
  Crown,
  Feather,
  Flame,
  Flower2,
  Heart,
  HeartHandshake,
  House,
  Leaf,
  Mars,
  Moon,
  Palette,
  Scale,
  Shield,
  Sparkles,
  Sun,
  Telescope,
  Venus,
  WandSparkles,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { AxisId } from '../types/assessment';

/**
 * Static canonical Lucide icon lookup map for axes.json & personas.json.
 * Uses strictly verified non-deprecated lucide-react@1.96.0 exports for optimal tree-shaking.
 */
export const ICON_MAP: Readonly<Record<string, LucideIcon>> = {
  // 5 Axis icons
  Sparkles,
  Flame,
  Crown,
  Compass,
  HeartHandshake,
  // 12 Persona icons
  Scale,
  Zap,
  Shield,
  WandSparkles,
  Sun,
  Wind,
  Heart,
  Flower2,
  Anchor,
  Telescope,
  Palette,
  Leaf,
};

export interface AxisPoleIconPair {
  left: LucideIcon;
  right: LucideIcon;
}

/**
 * Canonical left/right pole-tile icons for the 5 bipolar axes.
 * Uses House (canonical) rather than Home (alias).
 */
export const AXIS_POLE_ICONS: Readonly<Record<AxisId, AxisPoleIconPair>> = {
  attraction: { left: Mars, right: Venus },
  drive: { left: Flame, right: Moon },
  dominance: { left: Crown, right: Feather },
  exploration: { left: Compass, right: House },
  affection: { left: Heart, right: Sparkles },
};

export interface DynamicIconProps {
  name: string;
  className?: string;
}

export function DynamicIcon({ name, className = 'h-5 w-5' }: DynamicIconProps) {
  const IconComponent = ICON_MAP[name] ?? Sparkles;
  return (
    <IconComponent
      className={className}
      aria-hidden="true"
      focusable="false"
    />
  );
}

export interface IllustrationProps {
  className?: string;
}

/**
 * Original 8-petal floral brand mark in BlossomUp green & warm peach.
 */
export function BlossomMark({ className = 'h-8 w-8 shrink-0' }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* Diagonal warm peach petals (45, 135, 225, 315 deg) */}
      <ellipse
        cx="18"
        cy="8.5"
        rx="3.3"
        ry="6"
        fill="#EDB6A3"
        transform="rotate(45 18 18)"
      />
      <ellipse
        cx="18"
        cy="8.5"
        rx="3.3"
        ry="6"
        fill="#EDB6A3"
        transform="rotate(135 18 18)"
      />
      <ellipse
        cx="18"
        cy="8.5"
        rx="3.3"
        ry="6"
        fill="#EDB6A3"
        transform="rotate(225 18 18)"
      />
      <ellipse
        cx="18"
        cy="8.5"
        rx="3.3"
        ry="6"
        fill="#EDB6A3"
        transform="rotate(315 18 18)"
      />
      {/* Cardinal brand green petals (0, 90, 180, 270 deg) */}
      <ellipse cx="18" cy="8.2" rx="3.4" ry="6.2" fill="#0B784E" />
      <ellipse
        cx="18"
        cy="8.2"
        rx="3.4"
        ry="6.2"
        fill="#0B784E"
        transform="rotate(90 18 18)"
      />
      <ellipse
        cx="18"
        cy="8.2"
        rx="3.4"
        ry="6.2"
        fill="#0B784E"
        transform="rotate(180 18 18)"
      />
      <ellipse
        cx="18"
        cy="8.2"
        rx="3.4"
        ry="6.2"
        fill="#0B784E"
        transform="rotate(270 18 18)"
      />
      {/* Center blossom core */}
      <circle cx="18" cy="18" r="4.2" fill="#FCF7F5" />
      <circle cx="18" cy="18" r="1.8" fill="#0B784E" />
    </svg>
  );
}

/**
 * Original flat-vector editorial illustration for the Persona Hero card.
 */
export function PersonaHeroIllustration({
  className = 'mx-auto mt-5 h-auto w-full max-w-[248px] print:max-w-[180px]',
}: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 280 144"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* Layered sunlit arches */}
      <path
        d="M36 128C36 72.772 82.562 28 140 28C197.438 28 244 72.772 244 128H36Z"
        fill="#F2D6CE"
      />
      <path
        d="M68 128C68 88.236 100.236 56 140 56C179.764 56 212 88.236 212 128H68Z"
        fill="#EDB6A3"
      />
      {/* Intersecting botanical leaves */}
      <path
        d="M140 124C112 114 96 92 98 62C126 68 140 90 140 124Z"
        fill="#67AA90"
      />
      <path
        d="M140 124C168 114 184 92 182 62C154 68 140 90 140 124Z"
        fill="#0B784E"
      />
      {/* Leaf central veins */}
      <path
        d="M106 72C118 88 129 104 140 124"
        stroke="#FCF7F5"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M174 72C162 88 151 104 140 124"
        stroke="#D6ECE4"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Minimalist harmony orb & compass halo */}
      <circle
        cx="140"
        cy="66"
        r="20"
        fill="#FCF7F5"
        stroke="#072638"
        strokeWidth="1.75"
      />
      <path
        d="M140 52L143.6 62.4L154 66L143.6 69.6L140 80L136.4 69.6L126 66L136.4 62.4L140 52Z"
        fill="#E29B7B"
        stroke="#072638"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Subtle geometric ground baseline & sparkle accents */}
      <line
        x1="28"
        y1="128"
        x2="252"
        y2="128"
        stroke="#072638"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="64" cy="46" r="4" fill="#E29B7B" />
      <circle cx="218" cy="48" r="3.5" fill="#0B784E" />
      <path
        d="M204 28L206 33L211 35L206 37L204 42L202 37L197 35L202 33L204 28Z"
        fill="#E29B7B"
      />
      <path
        d="M78 24L79.5 28L83.5 29.5L79.5 31L78 35L76.5 31L72.5 29.5L76.5 28L78 24Z"
        fill="#67AA90"
      />
    </svg>
  );
}

/**
 * Original flat-vector botanical/harmony vignette for the Priorities card.
 */
export function PrioritiesIllustration({
  className = 'mx-auto mt-5 h-auto w-full max-w-[220px] print:max-w-[150px]',
}: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 240 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* Soft mint wave hill */}
      <path
        d="M16 98C46 68 88 64 120 76C152 88 194 74 224 98H16Z"
        fill="#C9E4DA"
      />
      {/* Twin sprouting botanical stems */}
      <path
        d="M84 96C84 72 94 52 114 38"
        stroke="#0B784E"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <ellipse
        cx="94"
        cy="60"
        rx="12"
        ry="6.5"
        fill="#67AA90"
        transform="rotate(-32 94 60)"
      />
      <ellipse
        cx="109"
        cy="42"
        rx="10"
        ry="5.5"
        fill="#EDB6A3"
        transform="rotate(-18 109 42)"
      />
      <path
        d="M156 96C156 72 146 52 126 38"
        stroke="#0B784E"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <ellipse
        cx="146"
        cy="60"
        rx="12"
        ry="6.5"
        fill="#0B784E"
        transform="rotate(32 146 60)"
      />
      <ellipse
        cx="131"
        cy="42"
        rx="10"
        ry="5.5"
        fill="#EDB6A3"
        transform="rotate(18 131 42)"
      />
      {/* Balanced heart-circle constellation */}
      <circle
        cx="120"
        cy="34"
        r="14"
        fill="#FCF7F5"
        stroke="#072638"
        strokeWidth="1.6"
      />
      <path
        d="M120 41.2C120 41.2 112.5 36.4 112.5 31.6C112.5 29.2 114.3 27.5 116.5 27.5C118.1 27.5 119.4 28.4 120 29.7C120.6 28.4 121.9 27.5 123.5 27.5C125.7 27.5 127.5 29.2 127.5 31.6C127.5 36.4 120 41.2 120 41.2Z"
        fill="#EDB6A3"
        stroke="#072638"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <circle cx="62" cy="54" r="3" fill="#EDB6A3" />
      <circle cx="178" cy="54" r="3" fill="#67AA90" />
      <line
        x1="24"
        y1="98"
        x2="216"
        y2="98"
        stroke="#072638"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
