export const duration = {
  fast: 0.12,
  base: 0.24,
  cardFlight: 0.26,
  cardLand: 0.18,
  pass: 0.32,
} as const;

export const ease = {
  out: [0.22, 1, 0.36, 1] as const,
  inOut: [0.65, 0, 0.35, 1] as const,
} as const;

export const spring = {
  type: "spring",
  stiffness: 420,
  damping: 30,
  mass: 0.9,
} as const;
