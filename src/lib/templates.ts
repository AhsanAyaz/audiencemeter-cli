export const TEMPLATES = {
  talk: {
    durationMinutes: 45,
    ratings: [
      { label: 'Content Quality', maxValue: 5 },
      { label: 'Delivery', maxValue: 5 },
      { label: 'Clarity', maxValue: 5 },
    ],
    links: [],
  },
  workshop: {
    durationMinutes: 120,
    ratings: [
      { label: 'Content Quality', maxValue: 5 },
      { label: 'Hands-on Experience', maxValue: 5 },
      { label: 'Pace', maxValue: 5 },
      { label: 'Clarity', maxValue: 5 },
    ],
    links: [],
  },
} as const;

export type TemplateName = keyof typeof TEMPLATES;

export function getTemplate(name: string) {
  if (!(name in TEMPLATES)) {
    return null;
  }
  return TEMPLATES[name as TemplateName];
}

export function getTemplateNames(): string[] {
  return Object.keys(TEMPLATES);
}
