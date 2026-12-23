import { StyleSheet, type TextStyle } from 'react-native';

// Typography: Poppins only, as the HRMS web (MOBILE-APP-PLAN.md §2.4). React Native needs one
// family per weight, so styles name the family instead of a fontWeight.

export const FONT = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
} as const;

const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

export const type = StyleSheet.create({
  /** Page h1 on the web: text-[28px] font-bold tracking-tight */
  title: { fontFamily: FONT.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.5 },
  /** The live timer on the hero punch card */
  hero: { fontFamily: FONT.bold, fontSize: 32, lineHeight: 38, ...tabular },
  /** Card titles */
  section: { fontFamily: FONT.semibold, fontSize: 18, lineHeight: 26 },
  /** List item titles */
  item: { fontFamily: FONT.semibold, fontSize: 15, lineHeight: 21 },
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: FONT.medium, fontSize: 15, lineHeight: 22 },
  /** The web's common text-[13px] font-medium */
  meta: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: FONT.medium, fontSize: 12, lineHeight: 16 },
  /** text-[11px] uppercase tracking-widest (stepper / KPI labels) */
  overline: {
    fontFamily: FONT.semibold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  button: { fontFamily: FONT.semibold, fontSize: 15, lineHeight: 20 },
  /** Numbers: hours, ₹ amounts, balances */
  number: { fontFamily: FONT.semibold, fontSize: 22, lineHeight: 28, ...tabular },
  tabular,
});

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;
export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 } as const;
