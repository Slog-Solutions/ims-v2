import { bouncy, easeOut, soft } from './tokens.ts';

export const fadeUpVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: easeOut },
  },
};

export const catalogCardVariants = {
  hidden: {
    opacity: 0,
    y: 32,
    scale: 0.96,
    filter: 'blur(6px)',
  },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: { ...soft, delay },
  }),
  exit: {
    opacity: 0,
    scale: 0.9,
    filter: 'blur(6px)',
    transition: { duration: 0.3, ease: easeOut },
  },
};

export const sidebarIconVariants = {
  hidden: { opacity: 0, scale: 0.6 },
  visible: (delay = 0) => ({
    opacity: 1,
    scale: 1,
    transition: { ...bouncy, delay },
  }),
};
