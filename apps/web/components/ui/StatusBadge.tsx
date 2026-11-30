import React from 'react';

export type BadgeStatus =
  | 'PENDING'
  | 'ASSIGNED'
  | 'IN_TRANSIT'
  | 'RESCUED'
  | 'CANCELLED'
  | 'PROPOSED'
  | 'COMMITTED'
  | 'AVAILABLE'
  | 'BUSY'
  | 'OFFLINE'
  | 'VERIFIED'
  | 'UNVERIFIED';

interface StatusBadgeProps {
  status: BadgeStatus | string;
  className?: string;
  showDot?: boolean;
}

export function StatusBadge({ status, className = '', showDot = true }: StatusBadgeProps) {
  const norm = status.toUpperCase();

  let colorClasses = 'bg-[#1C1C1C] text-[#A3A3A3] border-[#333333]';
  let dotColor = 'bg-[#8A8A8A]';

  if (norm === 'PENDING' || norm === 'UNVERIFIED' || norm === 'PROPOSED' || norm === 'BUSY') {
    colorClasses = 'bg-[#FBBF24]/10 text-[#FBBF24] border-[#FBBF24]/30';
    dotColor = 'bg-[#FBBF24]';
  } else if (norm === 'ASSIGNED' || norm === 'IN_TRANSIT') {
    colorClasses = 'bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/30';
    dotColor = norm === 'IN_TRANSIT' ? 'bg-[#38BDF8] animate-pulse' : 'bg-[#38BDF8]';
  } else if (
    norm === 'COMMITTED' ||
    norm === 'VERIFIED' ||
    norm === 'RESCUED' ||
    norm === 'AVAILABLE'
  ) {
    colorClasses = 'bg-[#2DD4BF]/10 text-[#2DD4BF] border-[#2DD4BF]/30';
    dotColor = 'bg-[#4ADE80]';
  } else if (norm === 'CANCELLED' || norm === 'OFFLINE') {
    colorClasses = 'bg-[#F87171]/10 text-[#F87171] border-[#F87171]/30';
    dotColor = 'bg-[#F87171]';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-geist-mono font-medium uppercase tracking-wider border ${colorClasses} ${className}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />}
      <span>{status}</span>
    </span>
  );
}

export default StatusBadge;
