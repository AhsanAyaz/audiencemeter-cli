export const TEMPLATES = {
  talk: {
    description: 'Conference talk or presentation (45 min)',
    durationMinutes: 45,
    ratings: [
      { label: 'Content Quality', maxValue: 5 },
      { label: 'Delivery', maxValue: 5 },
      { label: 'Clarity', maxValue: 5 },
    ],
    links: [],
  },
  workshop: {
    description: 'Hands-on workshop or lab session (120 min)',
    durationMinutes: 120,
    ratings: [
      { label: 'Content Quality', maxValue: 5 },
      { label: 'Hands-on Experience', maxValue: 5 },
      { label: 'Pace', maxValue: 5 },
      { label: 'Clarity', maxValue: 5 },
    ],
    links: [],
  },
  lightning: {
    description: 'Lightning talk (10 min)',
    durationMinutes: 10,
    ratings: [
      { label: 'Content Quality', maxValue: 5 },
      { label: 'Delivery', maxValue: 5 },
    ],
    links: [],
  },
  panel: {
    description: 'Panel discussion (60 min)',
    durationMinutes: 60,
    ratings: [
      { label: 'Topic Relevance', maxValue: 5 },
      { label: 'Discussion Quality', maxValue: 5 },
      { label: 'Moderation', maxValue: 5 },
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
