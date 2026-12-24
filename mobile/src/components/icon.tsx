import Svg, { Path } from 'react-native-svg';

// Icon set copied from the Enterprise app's components/icon.tsx (commit c0679c14), plus HRMS icons.
// Decorative: callers carry the accessible label on the surrounding control.

const ICON_PATHS = {
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  alert: 'M12 4l9 16H3L12 4zm0 6v4m0 3v.01',
  x: 'M6 6l12 12M18 6L6 18',
  arrow: 'M5 12h14m-6-6l6 6-6 6',
  scan: 'M4 8V5a1 1 0 011-1h3m8 0h3a1 1 0 011 1v3m0 8v3a1 1 0 01-1 1h-3m-8 0H5a1 1 0 01-1-1v-3M7 12h10',
  home: 'M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1v-8z',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  inbox: 'M4 13l2.5-8h11L20 13v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zm0 0h5l1 2h4l1-2h5',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 8a7 7 0 0114 0',
  cloudOff: 'M3 3l18 18M8 18H7a4 4 0 01-1-7.9M11 6.1A6 6 0 0117.7 10 4 4 0 0120 17',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  shield: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6l7-3zm-3 9l2 2 4-4',
  qr: 'M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 0h2v2h-2v-2zm4 0h2v2h-2zm-4 4h2v2h-2zm4 0h2v2h-2z',
  file: 'M14 3H7a1 1 0 00-1 1v16a1 1 0 001 1h10a1 1 0 001-1V7l-4-4zm0 0v4h4M9 12h6M9 16h6',
  users:
    'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zm-6 9a6 6 0 0112 0m2-9a3 3 0 100-6m4 15a5 5 0 00-4-4.9',
  truck:
    'M3 6h11v10H3V6zm11 4h4l3 3v3h-7v-6zM7 19a2 2 0 100-4 2 2 0 000 4zm10 0a2 2 0 100-4 2 2 0 000 4z',
  rupee: 'M7 4h10M7 8h10M7 4c6 0 6 8 0 8h-1l8 8',
  chart: 'M4 20V10m6 10V4m6 16v-7m4 7H3',
  lock: 'M6 11h12v9H6v-9zm2 0V8a4 4 0 018 0v3',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z',
  eyeOff:
    'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6zM4 4l16 16',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4V8zm8 9a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  grid: 'M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z',
  folder: 'M3 6a1 1 0 011-1h5l2 2h9a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V6z',
  cart: 'M3 4h2l2.5 11h11L21 7H6.2M9 20a1 1 0 100-2 1 1 0 000 2zm9 0a1 1 0 100-2 1 1 0 000 2z',
  calendar: 'M4 6h16v14H4V6zm0 4h16M8 3v4m8-4v4',
  bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4l2-2zm4 4h4',
  refresh: 'M20 11a8 8 0 00-14.3-4.9L4 8m0-5v5h5m-5 5a8 8 0 0014.3 4.9L20 16m0 5v-5h-5',
  flask: 'M9 3h6M10 3v6l-5.5 9.5A1 1 0 005.4 20h13.2a1 1 0 00.9-1.5L14 9V3',
  settings:
    'M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-3a7.4 7.4 0 00-.1-1.3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 00-2.2-1.3L14.3 3h-4l-.4 2.4a7.6 7.6 0 00-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 000 2.6l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 002.2 1.3l.4 2.4h4l.4-2.4a7.6 7.6 0 002.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3z',
  table: 'M4 5h16v14H4V5zm0 5h16M4 15h16M10 5v14',
  menu: 'M4 7h16M4 12h16M4 17h16',
  filter: 'M4 5h16l-6 7.5V19l-4-2v-4.5L4 5z',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zm0-13v2m0 14v2M5.6 5.6l1.4 1.4m10 10l1.4 1.4M3 12h2m14 0h2M5.6 18.4L7 17M17 7l1.4-1.4',
  moon: 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z',
  monitor: 'M3 5h18v11H3V5zm6 15h6m-3-4v4',
  flash: 'M13 3L5 14h6l-1 7 8-11h-6l1-7z',
  logout: 'M15 4h3a1 1 0 011 1v14a1 1 0 01-1 1h-3M10 8l-4 4 4 4M6 12h10',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zm0-13v4l3 2',
  coffee: 'M5 8h11v5a5 5 0 01-5 5h-1a5 5 0 01-5-5V8zm11 1h1.5a2.5 2.5 0 010 5H16M8 3v2m3-2v2m3-2v2',
  pause: 'M8 5v14m8-14v14',
  briefcase: 'M4 8h16v11H4V8zm5 0V6a1 1 0 011-1h4a1 1 0 011 1v2M4 13h16',
  megaphone: 'M4 10v4h3l7 4V6L7 10H4zm14-1a4 4 0 010 6',
  task: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  gift: 'M4 11h16v9H4v-9zm-1-4h18v4H3V7zm9 0v13M12 7c-1.5-3-5-3-5-1s2.5 1 5 1zm0 0c1.5-3 5-3 5-1s-2.5 1-5 1z',
  mail: 'M4 6h16v12H4V6zm0 0l8 7 8-7',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a1 1 0 01-1 1A16 16 0 014 5a1 1 0 011-1z',
  pin: 'M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11zm0-8a3 3 0 100-6 3 3 0 000 6z',
  chevron: 'M9 6l6 6-6 6',
  // lucide shapes the web sidebar uses (src/ui/layout/navigation.ts)
  dashboard: 'M3 3h7v9H3V3zm11 0h7v5h-7V3zm0 9h7v9h-7v-9zM3 16h7v5H3v-5z',
  clipboard: 'M9 3h6v3H9V3zM8 4.5H6a1 1 0 00-1 1V20a1 1 0 001 1h12a1 1 0 001-1V5.5a1 1 0 00-1-1h-2M12 11h4M12 16h4M8 11h.01M8 16h.01',
  wallet: 'M19 7V5a1 1 0 00-1-1H5a2 2 0 000 4h15a1 1 0 011 1v3m0 4v3a1 1 0 01-1 1H5a2 2 0 01-2-2V6m18 6h-4a2 2 0 000 4h4v-4z',
  calendarCheck: 'M4 6h16v14H4V6zm0 4h16M8 3v4m8-4v4M9 15l2 2 4-4',
  download: 'M12 4v11m-5-5l5 5 5-5M5 20h14',
  share: 'M12 15V4m-4 4l4-4 4 4M5 12v7a1 1 0 001 1h12a1 1 0 001-1v-7',
  fingerprint: 'M12 11v3a8 8 0 01-2 5M8 8.5A5 5 0 0117 11v2m-12 2a10 10 0 00.5-4 6.5 6.5 0 0110-5.5M15 16a12 12 0 01-1 4',
} as const;

export type IconName = keyof typeof ICON_PATHS;
export const isIconName = (name: string): name is IconName => name in ICON_PATHS;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={ICON_PATHS[name]} />
    </Svg>
  );
}
