'use client';

import React from 'react';
import type { UnservedRequest } from '@floodrelay/shared';
import { IconInfo, IconRequests } from '../OperatorIcons';

interface RepairWarningsProps {
  warnings?: string[];
  unservedRequests?: UnservedRequest[];
}

export default function RepairWarnings({
  warnings = [],
  unservedRequests = [],
}: RepairWarningsProps) {
  if (warnings.length === 0 && unservedRequests.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {warnings.length > 0 && (
        <div className="bg-[#FBBF24]/10 border border-[#FBBF24]/30 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FBBF24]">
            <IconInfo className="w-3.5 h-3.5" />
            <span>Solver Operational Constraints &amp; Hazard Warnings</span>
          </div>
          <ul className="space-y-1.5 text-xs text-[#A3A3A3]">
            {warnings.map((w, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="text-[#FBBF24] font-bold">·</span>
                <span>{w}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {unservedRequests.length > 0 && (
        <div className="bg-[#F87171]/10 border border-[#F87171]/30 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F87171]">
            <IconRequests className="w-3.5 h-3.5" />
            <span>Unserved Incidents in Repaired Plan ({unservedRequests.length})</span>
          </div>
          <ul className="space-y-1.5 text-xs text-[#A3A3A3]">
            {unservedRequests.map((u, idx) => (
              <li key={idx} className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1">
                  <span className="font-geist-mono font-semibold text-[#FAFAFA]">
                    {u.requestId}:
                  </span>
                  <span className="text-[11px] font-medium text-[#F87171]">
                    {u.reason.replace(/_/g, ' ')}
                  </span>
                </div>
                {u.details && (
                  <span className="text-[10px] text-[#8A8A8A] text-right">{u.details}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
