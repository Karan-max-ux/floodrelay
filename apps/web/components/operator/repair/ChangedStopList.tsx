'use client';

import React, { useState, useMemo } from 'react';
import type { StopDiffItem, StopDiffStatus } from '@/lib/fixtures/repairFixtures';
import {
  IconCheck,
  IconChevronRight,
  IconClose,
  IconInfo,
  IconLock,
  IconPlus,
  IconRefresh,
} from '../OperatorIcons';

interface ChangedStopListProps {
  stopDiffs: StopDiffItem[];
}

export default function ChangedStopList({ stopDiffs }: ChangedStopListProps) {
  const [filter, setFilter] = useState<'ALL' | 'CHANGED_ONLY' | 'FROZEN' | 'REASSIGNED'>('ALL');

  const filteredStops = useMemo(() => {
    return stopDiffs.filter((item) => {
      if (filter === 'CHANGED_ONLY') {
        return item.status !== 'UNCHANGED';
      }
      if (filter === 'FROZEN') {
        return item.status === 'FROZEN';
      }
      if (filter === 'REASSIGNED') {
        return item.status === 'REASSIGNED';
      }
      return true;
    });
  }, [stopDiffs, filter]);

  const getStatusBadge = (status: StopDiffStatus) => {
    switch (status) {
      case 'FROZEN':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-geist-mono font-semibold bg-[#FBBF24]/10 text-[#FBBF24] border border-[#FBBF24]/30">
            <IconLock className="w-3 h-3" />
            FROZEN
          </span>
        );
      case 'ADDED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-geist-mono font-semibold bg-[#4ADE80]/10 text-[#4ADE80] border border-[#4ADE80]/30">
            <IconPlus className="w-3 h-3" />
            ADDED
          </span>
        );
      case 'REMOVED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-geist-mono font-semibold bg-[#F87171]/10 text-[#F87171] border border-[#F87171]/30">
            <IconClose className="w-3 h-3" />
            REMOVED
          </span>
        );
      case 'REASSIGNED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-geist-mono font-semibold bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/30">
            <IconRefresh className="w-3 h-3" />
            REASSIGNED
          </span>
        );
      case 'REORDERED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-geist-mono font-semibold bg-[#A78BFA]/10 text-[#A78BFA] border border-[#A78BFA]/30">
            <IconInfo className="w-3 h-3" />
            REORDERED
          </span>
        );
      case 'UNCHANGED':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-geist-mono font-medium bg-[#141414] text-[#8A8A8A] border border-[#262626]">
            <IconCheck className="w-3 h-3" />
            UNCHANGED
          </span>
        );
    }
  };

  return (
    <div className="bg-[#1C1C1C] border border-[#262626] rounded-xl overflow-hidden">
      <div className="p-3.5 border-b border-[#262626] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[#FAFAFA]">
            Stop-by-Stop Modification Breakdown
          </span>
          <span className="text-xs text-[#8A8A8A] font-geist-mono tabular-nums">
            ({filteredStops.length})
          </span>
        </div>

        <div className="flex items-center gap-1 bg-[#141414] p-1 rounded-lg border border-[#262626] text-xs">
          <button
            onClick={() => setFilter('ALL')}
            className={`px-2.5 py-1 rounded font-medium transition-colors ${
              filter === 'ALL'
                ? 'bg-[#FAFAFA] text-[#0A0A0A]'
                : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
            }`}
            type="button"
          >
            All Stops ({stopDiffs.length})
          </button>
          <button
            onClick={() => setFilter('CHANGED_ONLY')}
            className={`px-2.5 py-1 rounded font-medium transition-colors ${
              filter === 'CHANGED_ONLY'
                ? 'bg-[#FAFAFA] text-[#0A0A0A]'
                : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
            }`}
            type="button"
          >
            Changed Only
          </button>
          <button
            onClick={() => setFilter('FROZEN')}
            className={`px-2.5 py-1 rounded font-medium transition-colors ${
              filter === 'FROZEN'
                ? 'bg-[#FAFAFA] text-[#0A0A0A]'
                : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
            }`}
            type="button"
          >
            Frozen
          </button>
          <button
            onClick={() => setFilter('REASSIGNED')}
            className={`px-2.5 py-1 rounded font-medium transition-colors ${
              filter === 'REASSIGNED'
                ? 'bg-[#FAFAFA] text-[#0A0A0A]'
                : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
            }`}
            type="button"
          >
            Reassigned
          </button>
        </div>
      </div>

      <div className="divide-y divide-[#262626] max-h-96 overflow-y-auto">
        {filteredStops.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#8A8A8A]">
            No stops match the selected filter.
          </div>
        ) : (
          filteredStops.map((item, idx) => (
            <div
              key={`${item.targetId}-${item.type}-${idx}`}
              className="p-3 hover:bg-[#141414]/70 transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5">{getStatusBadge(item.status)}</div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-geist-mono font-semibold text-[#FAFAFA] text-sm">
                      {item.targetId}
                    </span>
                    <span
                      className={`text-[10px] font-geist-mono font-semibold px-1.5 py-0.2 rounded border ${
                        item.type === 'PICKUP'
                          ? 'bg-[#FBBF24]/10 text-[#FBBF24] border-[#FBBF24]/30'
                          : 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30'
                      }`}
                    >
                      {item.type}
                    </span>
                    <span className="text-[11px] text-[#8A8A8A] font-geist-mono tabular-nums">
                      {item.passengers} pax
                    </span>
                  </div>

                  {item.notes && (
                    <div className="text-[11px] text-[#A3A3A3] mt-0.5 flex items-center gap-1">
                      <IconChevronRight className="w-3 h-3 text-[#2DD4BF]" />
                      <span>{item.notes}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-4 text-[11px] font-geist-mono shrink-0 self-end sm:self-center tabular-nums">
                <div className="text-right">
                  <div className="text-[10px] text-[#8A8A8A] uppercase">Vehicle</div>
                  <div className="font-semibold text-[#FAFAFA]">
                    {item.baselineResourceId === item.repairedResourceId ? (
                      item.repairedResourceId || item.baselineResourceId
                    ) : (
                      <span className="flex items-center gap-1">
                        <span className="line-through text-[#8A8A8A]">
                          {item.baselineResourceId || 'None'}
                        </span>
                        <span className="text-[#38BDF8] font-bold">→</span>
                        <span className="text-[#38BDF8] font-semibold">
                          {item.repairedResourceId || 'None'}
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right min-w-[60px]">
                  <div className="text-[10px] text-[#8A8A8A] uppercase">Stop #</div>
                  <div className="font-semibold text-[#FAFAFA]">
                    {item.baselineStopNumber === item.repairedStopNumber ? (
                      `#${item.repairedStopNumber || item.baselineStopNumber}`
                    ) : (
                      <span className="flex items-center gap-1">
                        <span className="line-through text-[#8A8A8A]">
                          #{item.baselineStopNumber}
                        </span>
                        <span className="text-[#A78BFA] font-bold">→</span>
                        <span className="text-[#A78BFA] font-semibold">
                          #{item.repairedStopNumber}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
