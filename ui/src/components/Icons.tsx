import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>
const base = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export const Paperclip = (p: P) => (
  <svg {...base} {...p}><path d="M21 11.5l-8.6 8.6a5.5 5.5 0 01-7.8-7.8l8.6-8.6a3.7 3.7 0 015.2 5.2l-8.6 8.6a1.8 1.8 0 01-2.6-2.6l7.9-7.9" /></svg>
)
export const ArrowUp = (p: P) => (
  <svg {...base} strokeWidth={2.2} {...p}><path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" /></svg>
)
export const Warning = (p: P) => (
  <svg {...base} {...p}><path d="M12 3.5l9.5 16.5h-19z" /><path d="M12 10v4.5M12 17.5v.01" /></svg>
)
export const Stop = (p: P) => (
  <svg {...base} {...p}><rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor" stroke="none" /></svg>
)
export const Close = (p: P) => (
  <svg {...base} {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>
)
export const Compose = (p: P) => (
  <svg {...base} {...p}><path d="M12 4H6a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2v-6" /><path d="M17.5 3.5a2.1 2.1 0 013 3L12 15l-4 1 1-4z" /></svg>
)
export const Sidebar = (p: P) => (
  <svg {...base} {...p}><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /></svg>
)
export const Cube = (p: P) => (
  <svg {...base} {...p}><path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z" /><path d="M4 7.4l8 4.6 8-4.6M12 12v9.2" /></svg>
)
export const Sliders = (p: P) => (
  <svg {...base} {...p}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
)
export const Sparkle = (p: P) => (
  <svg {...base} {...p}><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /></svg>
)
export const Logo = (p: P) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="5.5" /><path d="M12 2.5v19M2.5 12h19" /></svg>
)
export const Chevron = (p: P) => (
  <svg {...base} {...p}><path d="M9 6l6 6-6 6" /></svg>
)
export const Copy = (p: P) => (
  <svg {...base} {...p}><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 8.5V6.5a2 2 0 00-2-2h-7a2 2 0 00-2 2v7a2 2 0 002 2h2" /></svg>
)
export const Check = (p: P) => (
  <svg {...base} strokeWidth={2.2} {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
)
