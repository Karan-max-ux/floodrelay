'use client';

import React from 'react';
import { IconCheck, IconClose, IconInfo, IconLock, IconPlus, IconRefresh } from '../OperatorIcons';

interface ChurnSummaryProps {
  churnPercent: number;
  movedRequestsCount: number;
  addedStopsCount: number;
  removedStopsCount: number;
  reassignedStopsCount: number;
  reorderedStopsCount: number;
  frozenStopsCount: number;
  unchangedStopsCount: number;
}

export default function ChurnSummary({
  churnPercent,
  movedRequestsCount,
  addedStopsCount,
  removedStopsCount,
  reassignedStopsCount,
  reorderedStopsCount,
  frozenStopsCount,
  unchangedStopsCount,
}: ChurnSummaryProps) {
  const getChurnSeverity = (pct: number) => {
    if (pct <= 20) {
      return {
        label: 'Low Churn — Minimal field disruption',
        badgeClass: 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30',
        barClass: 'bg-[#4ADE80]',
      };
    }
    if (pct <= 45) {
      return {
        label: 'Moderate Churn — Manageable route adjustments',
        badgeClass: 'bg-[#FBBF24]/10 text-[#FBBF24] border-[#FBBF24]/30',
        barClass: 'bg-[#FBBF24]',
      };
    }
    return {
      label: 'High Churn — Significant redeployment of resources',
      badgeClass: 'bg-[#F87171]/10 text-[#F87171] border-[#F87171]/30',
      barClass: 'bg-[#F87171]',
    };
  };

  const isChurnValid = churnPercent != null && !isNaN(churnPercent);
  const severity = isChurnValid
    ? getChurnSeverity(churnPercent)
    : {
        label: 'Metric not available',
        badgeClass: 'bg-[#141414] text-[#8A8A8A] border-[#262626]',
        barClass: 'bg-[#333333]',
      };

  return (
    <div className="bg-[#1C1C1C] border border-[#262626] rounded-xl p-4 space-y-4">
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <IconRefresh className="w-4 h-4 text-[#2DD4BF]" />
            <span className="text-sm font-semibold text-[#FAFAFA]">
              Plan Churn &amp; Stability Analysis
            </span>
          </div>
          <span
            className={`text-xs font-medium px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 w-fit ${severity.badgeClass}`}
          >
            <span className="font-geist-mono font-semibold tabular-nums">
              {isChurnValid ? `${churnPercent}% Churn` : 'Not available'}
            </span>
            <span>·</span>
            <span>{severity.label}</span>
          </span>
        </div>

        <div className="w-full bg-[#141414] h-2 rounded-full overflow-hidden border border-[#262626]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${severity.barClass}`}
            style={{ width: `${isChurnValid ? Math.min(churnPercent, 100) : 0}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-[#8A8A8A] font-geist-mono mt-1.5 tabular-nums">
          <span>0% (No change)</span>
          <span>{movedRequestsCount} modified request assignments</span>
          <span>100% (Total overhaul)</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 pt-2 border-t border-[#262626]">
        <div className="bg-[#141414] border border-[#FBBF24]/30 rounded-lg p-2.5 text-center">
          <div className="text-[10px] font-semibold text-[#FBBF24] uppercase tracking-wider flex items-center justify-center gap-1">
            <IconLock className="w-3 h-3" />
            Frozen
          </div>
          <div className="text-lg font-semibold font-geist-mono text-[#FAFAFA] mt-1 tabular-nums">
            {frozenStopsCount}
          </div>
          <div className="text-[9px] text-[#8A8A8A] mt-0.5">Preserved in place</div>
        </div>

        <div className="bg-[#141414] border border-[#38BDF8]/30 rounded-lg p-2.5 text-center">
          <div className="text-[10px] font-semibold text-[#38BDF8] uppercase tracking-wider flex items-center justify-center gap-1">
            <IconRefresh className="w-3 h-3" />
            Reassigned
          </div>
          <div className="text-lg font-semibold font-geist-mono text-[#FAFAFA] mt-1 tabular-nums">
            {reassignedStopsCount}
          </div>
          <div className="text-[9px] text-[#8A8A8A] mt-0.5">Moved to new vehicle</div>
        </div>

        <div className="bg-[#141414] border border-[#A78BFA]/30 rounded-lg p-2.5 text-center">
          <div className="text-[10px] font-semibold text-[#A78BFA] uppercase tracking-wider flex items-center justify-center gap-1">
            <IconInfo className="w-3 h-3" />
            Reordered
          </div>
          <div className="text-lg font-semibold font-geist-mono text-[#FAFAFA] mt-1 tabular-nums">
            {reorderedStopsCount}
          </div>
          <div className="text-[9px] text-[#8A8A8A] mt-0.5">Sequence shifted</div>
        </div>

        <div className="bg-[#141414] border border-[#4ADE80]/30 rounded-lg p-2.5 text-center">
          <div className="text-[10px] font-semibold text-[#4ADE80] uppercase tracking-wider flex items-center justify-center gap-1">
            <IconPlus className="w-3 h-3" />
            Added
          </div>
          <div className="text-lg font-semibold font-geist-mono text-[#FAFAFA] mt-1 tabular-nums">
            {addedStopsCount}
          </div>
          <div className="text-[9px] text-[#8A8A8A] mt-0.5">Newly scheduled</div>
        </div>

        <div className="bg-[#141414] border border-[#F87171]/30 rounded-lg p-2.5 text-center">
          <div className="text-[10px] font-semibold text-[#F87171] uppercase tracking-wider flex items-center justify-center gap-1">
            <IconClose className="w-3 h-3" />
            Dropped
          </div>
          <div className="text-lg font-semibold font-geist-mono text-[#FAFAFA] mt-1 tabular-nums">
            {removedStopsCount}
          </div>
          <div className="text-[9px] text-[#8A8A8A] mt-0.5">Deferred to unserved</div>
        </div>

        <div className="bg-[#141414] border border-[#262626] rounded-lg p-2.5 text-center">
          <div className="text-[10px] font-semibold text-[#A3A3A3] uppercase tracking-wider flex items-center justify-center gap-1">
            <IconCheck className="w-3 h-3" />
            Unchanged
          </div>
          <div className="text-lg font-semibold font-geist-mono text-[#FAFAFA] mt-1 tabular-nums">
            {unchangedStopsCount}
          </div>
          <div className="text-[9px] text-[#8A8A8A] mt-0.5">Identical position</div>
        </div>
      </div>
    </div>
  );
}
