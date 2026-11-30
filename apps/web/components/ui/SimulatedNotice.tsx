import React from 'react';

interface SimulatedNoticeProps {
  label?: string;
  message?: string;
  variant?: 'pill' | 'banner';
  className?: string;
}

export function SimulatedNotice({
  label,
  message,
  variant = 'pill',
  className = '',
}: SimulatedNoticeProps) {
  const text = message || label || 'SIMULATED DATA';

  if (variant === 'banner') {
    return (
      <div
        className={`bg-[#FBBF24]/10 border-b border-[#FBBF24]/25 text-[#FBBF24] px-4 py-1.5 text-center text-xs font-geist-mono flex items-center justify-center gap-2 ${className}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#FBBF24]" />
        <span className="font-semibold">{text}</span>
      </div>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-geist-mono font-semibold uppercase tracking-wider bg-[#FBBF24]/10 text-[#FBBF24] border border-[#FBBF24]/30 ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#FBBF24]" />
      <span>{text}</span>
    </span>
  );
}

export default SimulatedNotice;
