'use client';

import React from 'react';

export interface OperatorIconProps {
  className?: string;
}

const baseProps = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  viewBox: '0 0 24 24',
  'aria-hidden': true as const,
};

export function IconOverview({ className = 'w-[18px] h-[18px]' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export function IconRequests({ className = 'w-[18px] h-[18px]' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

export function IconLiveMap({ className = 'w-[18px] h-[18px]' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
      <line x1="9" y1="3" x2="9" y2="18" />
      <line x1="15" y1="6" x2="15" y2="21" />
    </svg>
  );
}

export function IconAssignments({ className = 'w-[18px] h-[18px]' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="6" cy="6" r="3" />
      <circle cx="18" cy="18" r="3" />
      <path d="M9 6h6a3 3 0 0 1 3 3v6" />
      <circle cx="6" cy="18" r="3" />
      <path d="M6 9v6" />
    </svg>
  );
}

export function IconEvents({ className = 'w-[18px] h-[18px]' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  );
}

export function IconAudit({ className = 'w-[18px] h-[18px]' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function IconBrandMark({ className = 'w-[18px] h-[18px]' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M2 12c2-2.2 4-2.2 6 0s4 2.2 6 0 4-2.2 6 0" />
      <path d="M2 17c2-2.2 4-2.2 6 0s4 2.2 6 0 4-2.2 6 0" />
      <path d="M12 3v6" />
      <path d="m9 6 3-3 3 3" />
    </svg>
  );
}

export function IconFleet({ className = 'w-[18px] h-[18px]' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />
      <path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76" />
      <path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6" />
      <path d="M12 10v4" />
      <path d="M12 2v3" />
    </svg>
  );
}

export function IconRefresh({ className = 'w-4 h-4' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </svg>
  );
}

export function IconLogout({ className = 'w-4 h-4' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export function IconMenu({ className = 'w-5 h-5' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="18" x2="20" y2="18" />
    </svg>
  );
}

export function IconClose({ className = 'w-4 h-4' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export function IconCopy({ className = 'w-3.5 h-3.5' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

export function IconCheck({ className = 'w-3.5 h-3.5' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function IconSearch({ className = 'w-4 h-4' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

export function IconLock({ className = 'w-3.5 h-3.5' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export function IconUnlock({ className = 'w-3.5 h-3.5' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 9.9-1" />
    </svg>
  );
}

export function IconChevronRight({ className = 'w-3.5 h-3.5' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

export function IconExternalLink({ className = 'w-3.5 h-3.5' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

export function IconPlus({ className = 'w-4 h-4' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

export function IconHazard({ className = 'w-4 h-4' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="12" cy="12" r="9" />
      <line x1="5.6" y1="5.6" x2="18.4" y2="18.4" />
    </svg>
  );
}

export function IconMedical({ className = 'w-3.5 h-3.5' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function IconInfo({ className = 'w-4 h-4' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

export function IconUser({ className = 'w-4 h-4' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

export function IconClock({ className = 'w-4 h-4' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={className}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

export function IconSun({ className = 'w-4 h-4' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={`pointer-events-none ${className}`}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

export function IconMoon({ className = 'w-4 h-4' }: OperatorIconProps) {
  return (
    <svg {...baseProps} className={`pointer-events-none ${className}`}>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}
