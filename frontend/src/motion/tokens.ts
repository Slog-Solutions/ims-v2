export const soft = {
  type: 'spring',
  stiffness: 120,
  damping: 20,
  mass: 0.8,
} as const;

export const snappy = {
  type: 'spring',
  stiffness: 380,
  damping: 30,
} as const;

export const bouncy = {
  type: 'spring',
  stiffness: 500,
  damping: 18,
} as const;

export const easeOut = [0.22, 1, 0.36, 1] as const;
export const staggerBase = 0.05;
