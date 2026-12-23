/**
 * Identidade visual do Minders.
 * Mesma paleta do protótipo aprovado: azul-marinho quase preto, ciano elétrico
 * para ação, e cores semânticas para os três vereditos possíveis.
 */
export const colors = {
  ink: '#060B16',
  surface: '#101B2E',
  surface2: '#16243B',
  line: '#1D2C44',
  lineSoft: '#17233A',

  cyan: '#19D8EF',
  blue: '#3B7BF6',
  gold: '#F5C86B',

  text: '#E7EEF9',
  muted: '#8698B5',
  dim: '#5F718F',

  danger: '#FF4D5E',
  dangerSoft: '#FF8A94',
  dangerBg: '#2A0F1A',

  warn: '#F2B33D',
  warnBg: '#2A2113',

  safe: '#2ED19A',
  safeSoft: '#63E0B6',
  safeBg: '#0D2620',
} as const;

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;

export const spacing = { xs: 6, sm: 10, md: 16, lg: 22, xl: 30 } as const;

/** Aparência de cada veredito em um só lugar: telas e listas leem daqui. */
export const verdictStyles = {
  AUTHENTIC: {
    label: 'Conteúdo Autêntico',
    shortLabel: 'Autêntico',
    color: colors.safe,
    softColor: colors.safeSoft,
    background: colors.safeBg,
    icon: 'shield-checkmark' as const,
  },
  INCONCLUSIVE: {
    label: 'Resultado Inconclusivo',
    shortLabel: 'Inconclusivo',
    color: colors.warn,
    softColor: colors.warn,
    background: colors.warnBg,
    icon: 'help-circle' as const,
  },
  SYNTHETIC_DETECTED: {
    label: 'Conteúdo Manipulado (Deepfake)',
    shortLabel: 'Falso',
    color: colors.danger,
    softColor: colors.dangerSoft,
    background: colors.dangerBg,
    icon: 'warning' as const,
  },
} as const;

export type VerdictKey = keyof typeof verdictStyles;

export function verdictStyle(verdict: string | null | undefined) {
  if (verdict && verdict in verdictStyles) return verdictStyles[verdict as VerdictKey];
  return verdictStyles.INCONCLUSIVE;
}
