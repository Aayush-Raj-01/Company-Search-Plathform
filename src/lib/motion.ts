import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(useGSAP, Flip);

export { Flip, gsap, useGSAP };

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const MOTION = {
  fast: 0.16,
  base: 0.24,
  slow: 0.34,
  countUp: 0.44,
  easeOut: 'power2.out',
  easeIn: 'power2.in',
  easePop: 'back.out(1.4)',
} as const;

export function getStatusBarColor(status: string): string {
  switch (status.trim().toLowerCase()) {
    case 'active':
      return 'var(--color-status-active-bar)';
    case 'strike off':
      return 'var(--color-status-strike-bar)';
    case 'amalgamated':
      return 'var(--color-status-amalg-bar)';
    case 'under liquidation':
      return 'var(--color-status-liq-bar)';
    default:
      return 'var(--color-status-neutral-bar)';
  }
}
