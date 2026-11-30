import React from 'react';
import type { UrgencyLevel } from '@floodrelay/shared';

interface UrgencyBadgeProps {
  urgency: UrgencyLevel | string;
  className?: string;
}

export function UrgencyBadge({ urgency, className = '' }: UrgencyBadgeProps) {
  const norm = urgency.toUpperCase();

  let badgeStyle = 'bg-[#1C1C1C] text-[#A3A3A3] border-[#333333]';
  let dotColor = 'bg-[#8A8A8A]';

  if (norm === 'CRITICAL') {
    badgeStyle = 'bg-[#F87171]/15 text-[#F87171] border-[#F87171]/35 font-semibold';
    dotColor = 'bg-[#F87171] animate-pulse';
  } else if (norm === 'HIGH' || norm === 'URGENT') {
    badgeStyle = 'bg-[#FB923C]/15 text-[#FB923C] border-[#FB923C]/35 font-semibold';
    dotColor = 'bg-[#FB923C]';
  } else if (norm === 'MEDIUM') {
    badgeStyle = 'bg-[#FBBF24]/10 text-[#FBBF24] border-[#FBBF24]/30 font-medium';
    dotColor = 'bg-[#FBBF24]';
  } else if (norm === 'LOW') {
    badgeStyle = 'bg-[#1C1C1C] text-[#A3A3A3] border-[#333333] font-medium';
    dotColor = 'bg-[#8A8A8A]';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-geist-mono uppercase tracking-wider border ${badgeStyle} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
      <span>{norm}</span>
    </span>
  );
}

export default UrgencyBadge;
