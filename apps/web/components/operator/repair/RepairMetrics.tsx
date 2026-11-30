'use client';

import React from 'react';
import type { SolverMetrics } from '@floodrelay/shared';

interface RepairMetricsProps {
  baselineMetrics?: SolverMetrics;
  repairedMetrics?: SolverMetrics;
  coverageDeltaPercent?: number;
  travelTimeDeltaMinutes?: number;
  highPriorityWaitDeltaMinutes?: number;
  unservedDelta?: number;
}

export default function RepairMetrics({
  baselineMetrics,
  repairedMetrics,
  coverageDeltaPercent = 0,
  travelTimeDeltaMinutes = 0,
  highPriorityWaitDeltaMinutes = 0,
  unservedDelta = 0,
}: RepairMetricsProps) {
  const baseCoverage = baselineMetrics?.coveragePercent;
  const repCoverage = repairedMetrics?.coveragePercent;

  const baseTravel = baselineMetrics?.totalTravelTimeMinutes;
  const repTravel = repairedMetrics?.totalTravelTimeMinutes;

  const baseWait = baselineMetrics?.highPriorityWaitTimeMinutes;
  const repWait = repairedMetrics?.highPriorityWaitTimeMinutes;

  const repServed = repairedMetrics?.servedRequestsCount;
  const baseUnserved = baselineMetrics?.unservedRequestsCount;
  const repUnserved = repairedMetrics?.unservedRequestsCount;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div className="bg-[#1C1C1C] border border-[#262626] rounded-xl p-3.5 flex flex-col justify-between">
        <div className="text-[11px] font-geist-mono font-semibold text-[#8A8A8A] uppercase tracking-wider">
          Population Coverage
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <div className="text-xl font-semibold font-geist-mono text-[#FAFAFA] tabular-nums">
            {repCoverage != null ? `${repCoverage}%` : 'Not available'}
          </div>
          <span
            className={`text-xs font-geist-mono font-semibold px-1.5 py-0.5 rounded border ${
              coverageDeltaPercent > 0
                ? 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30'
                : coverageDeltaPercent < 0
                  ? 'bg-[#F87171]/10 text-[#F87171] border-[#F87171]/30'
                  : 'bg-[#141414] text-[#8A8A8A] border-[#262626]'
            }`}
          >
            {coverageDeltaPercent > 0 ? `+${coverageDeltaPercent}%` : `${coverageDeltaPercent}%`}
          </span>
        </div>
        <div className="text-[10px] text-[#8A8A8A] mt-1 font-geist-mono tabular-nums">
          Baseline: {baseCoverage != null ? `${baseCoverage}%` : 'Not available'}
        </div>
      </div>

      <div className="bg-[#1C1C1C] border border-[#262626] rounded-xl p-3.5 flex flex-col justify-between">
        <div className="text-[11px] font-geist-mono font-semibold text-[#8A8A8A] uppercase tracking-wider">
          Fleet Travel Time
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <div className="text-xl font-semibold font-geist-mono text-[#FAFAFA] tabular-nums">
            {repTravel != null ? `${repTravel}m` : 'Not available'}
          </div>
          <span
            className={`text-xs font-geist-mono font-semibold px-1.5 py-0.5 rounded border ${
              travelTimeDeltaMinutes < 0
                ? 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30'
                : travelTimeDeltaMinutes > 0
                  ? 'bg-[#FBBF24]/10 text-[#FBBF24] border-[#FBBF24]/30'
                  : 'bg-[#141414] text-[#8A8A8A] border-[#262626]'
            }`}
          >
            {travelTimeDeltaMinutes > 0
              ? `+${travelTimeDeltaMinutes}m`
              : `${travelTimeDeltaMinutes}m`}
          </span>
        </div>
        <div className="text-[10px] text-[#8A8A8A] mt-1 font-geist-mono tabular-nums">
          Baseline: {baseTravel != null ? `${baseTravel}m` : 'Not available'}
        </div>
      </div>

      <div className="bg-[#1C1C1C] border border-[#262626] rounded-xl p-3.5 flex flex-col justify-between">
        <div className="text-[11px] font-geist-mono font-semibold text-[#8A8A8A] uppercase tracking-wider">
          Critical / High Wait
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <div className="text-xl font-semibold font-geist-mono text-[#FAFAFA] tabular-nums">
            {repWait != null ? `${repWait}m` : 'Not available'}
          </div>
          <span
            className={`text-xs font-geist-mono font-semibold px-1.5 py-0.5 rounded border ${
              highPriorityWaitDeltaMinutes < 0
                ? 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30'
                : highPriorityWaitDeltaMinutes > 0
                  ? 'bg-[#F87171]/10 text-[#F87171] border-[#F87171]/30'
                  : 'bg-[#141414] text-[#8A8A8A] border-[#262626]'
            }`}
          >
            {highPriorityWaitDeltaMinutes > 0
              ? `+${highPriorityWaitDeltaMinutes}m`
              : `${highPriorityWaitDeltaMinutes}m`}
          </span>
        </div>
        <div className="text-[10px] text-[#8A8A8A] mt-1 font-geist-mono tabular-nums">
          Baseline: {baseWait != null ? `${baseWait}m` : 'Not available'}
        </div>
      </div>

      <div className="bg-[#1C1C1C] border border-[#262626] rounded-xl p-3.5 flex flex-col justify-between">
        <div className="text-[11px] font-geist-mono font-semibold text-[#8A8A8A] uppercase tracking-wider">
          Unserved Incidents
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <div className="text-xl font-semibold font-geist-mono text-[#FAFAFA] tabular-nums">
            {repUnserved != null ? repUnserved : 'Not available'}
          </div>
          <span
            className={`text-xs font-geist-mono font-semibold px-1.5 py-0.5 rounded border ${
              unservedDelta < 0
                ? 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30'
                : unservedDelta > 0
                  ? 'bg-[#F87171]/10 text-[#F87171] border-[#F87171]/30'
                  : 'bg-[#141414] text-[#8A8A8A] border-[#262626]'
            }`}
          >
            {unservedDelta > 0 ? `+${unservedDelta}` : `${unservedDelta}`}
          </span>
        </div>
        <div className="text-[10px] text-[#8A8A8A] mt-1 font-geist-mono tabular-nums">
          Repaired: {repServed != null ? `${repServed} served` : 'Not available'} (Base unserved:{' '}
          {baseUnserved != null ? baseUnserved : 'Not available'})
        </div>
      </div>
    </div>
  );
}
