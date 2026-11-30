'use client';

import React from 'react';
import type { LivePollingStatus } from '@/hooks/useLivePolling';
import { formatRegionTime } from '@/lib/region';
import { IconRefresh } from './OperatorIcons';

export interface LiveStatusIndicatorProps {
  status: LivePollingStatus;
  lastUpdated: Date | null;
  onRefresh: () => void;
  isRefreshing: boolean;
  className?: string;
}

export function LiveStatusIndicator({
  status,
  lastUpdated,
  onRefresh,
  isRefreshing,
  className = '',
}: LiveStatusIndicatorProps) {
  let label = 'LIVE SYNCED';
  let badgeClass = 'bg-[#141414] text-[#4ADE80] border-[#262626]';
  let dotClass = 'bg-[#4ADE80]';

  switch (status) {
    case 'INITIAL_LOADING':
      label = 'SYNCING...';
      badgeClass = 'bg-[#141414] text-[#A3A3A3] border-[#262626]';
      dotClass = 'bg-[#A3A3A3] animate-pulse';
      break;
    case 'REFRESHING':
      label = 'UPDATING...';
      badgeClass = 'bg-[#141414] text-[#2DD4BF] border-[#2DD4BF]/30';
      dotClass = 'bg-[#2DD4BF] animate-ping';
      break;
    case 'UP_TO_DATE':
      label = 'LIVE SYNCED';
      badgeClass = 'bg-[#141414] text-[#4ADE80] border-[#262626]';
      dotClass = 'bg-[#4ADE80]';
      break;
    case 'STALE':
      label = 'STALE DATA';
      badgeClass = 'bg-[#FBBF24]/10 text-[#FBBF24] border-[#FBBF24]/30';
      dotClass = 'bg-[#FBBF24]';
      break;
    case 'OFFLINE':
      label = 'OFFLINE / RETRYING';
      badgeClass = 'bg-[#F87171]/10 text-[#F87171] border-[#F87171]/30';
      dotClass = 'bg-[#F87171] animate-pulse';
      break;
    case 'UNAUTHORIZED':
      label = 'AUTH REQUIRED';
      badgeClass = 'bg-[#F87171]/10 text-[#F87171] border-[#F87171]/30';
      dotClass = 'bg-[#F87171]';
      break;
    case 'FORBIDDEN':
      label = 'FORBIDDEN (403)';
      badgeClass = 'bg-[#FB923C]/10 text-[#FB923C] border-[#FB923C]/30';
      dotClass = 'bg-[#FB923C]';
      break;
  }

  const timeFormatted = lastUpdated ? formatRegionTime(lastUpdated, true) : null;

  return (
    <div className={`inline-flex items-center gap-2 ${className}`} data-testid="live-status-strip">
      <div
        className={`flex items-center gap-2 px-2.5 h-8 rounded-md border text-[11px] font-geist-mono font-medium transition-colors ${badgeClass}`}
        title={
          timeFormatted
            ? `Last successful telemetry sync: ${timeFormatted}`
            : 'No telemetry received yet'
        }
      >
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
        <span className="tracking-wider uppercase">{label}</span>
        {timeFormatted && (
          <>
            <span className="text-[#333333] hidden sm:inline">|</span>
            <span className="text-[#8A8A8A] hidden sm:inline tabular-nums">{timeFormatted}</span>
          </>
        )}
      </div>

      <button
        className={`h-8 px-2.5 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors focus:outline-none focus:ring-1 focus:ring-[#FAFAFA]/40 ${
          isRefreshing
            ? 'bg-[#141414] border-[#262626] text-[#8A8A8A] cursor-wait'
            : 'bg-[#1C1C1C] border-[#262626] text-[#FAFAFA] hover:bg-[#232323] hover:border-[#333333]'
        }`}
        disabled={isRefreshing}
        onClick={onRefresh}
        title="Force live telemetry refresh now"
        type="button"
      >
        <IconRefresh
          className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#2DD4BF]' : ''}`}
        />
        <span className="hidden md:inline">Refresh Now</span>
      </button>
    </div>
  );
}

export default LiveStatusIndicator;
