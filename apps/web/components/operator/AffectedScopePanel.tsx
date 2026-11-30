'use client';

import React from 'react';
import type { AffectedScopeResult } from '@/lib/api/types';
import { IconAssignments, IconInfo } from './OperatorIcons';

export interface AffectedScopePanelProps {
  scope: AffectedScopeResult;
  onTriggerRepair?: () => void;
  isRepairing?: boolean;
  canRequestRepair?: boolean;
}

export function AffectedScopePanel({
  scope,
  onTriggerRepair,
  isRepairing = false,
  canRequestRepair = true,
}: AffectedScopePanelProps) {
  return (
    <div className="space-y-3 text-xs text-[#FAFAFA]" data-testid="affected-scope-panel">
      <p className="text-[#A3A3A3] italic">Reason: {scope.reason}</p>

      <div className="grid grid-cols-2 gap-2.5 font-geist-mono text-[11px]">
        <div className="p-2.5 bg-[#141414] rounded-lg border border-[#262626]">
          <span className="text-[#8A8A8A] block">Affected Requests</span>
          <span className="text-sm font-semibold text-[#FAFAFA] tabular-nums">
            {scope.affectedRequestIds.length}
          </span>
          {scope.affectedRequestIds.length > 0 && (
            <span className="text-[10px] text-[#8A8A8A] block truncate">
              {scope.affectedRequestIds.join(', ')}
            </span>
          )}
        </div>

        <div className="p-2.5 bg-[#141414] rounded-lg border border-[#262626]">
          <span className="text-[#8A8A8A] block">Affected Resources</span>
          <span className="text-sm font-semibold text-[#FAFAFA] tabular-nums">
            {scope.affectedResourceIds.length}
          </span>
          {scope.affectedResourceIds.length > 0 && (
            <span className="text-[10px] text-[#8A8A8A] block truncate">
              {scope.affectedResourceIds.join(', ')}
            </span>
          )}
        </div>

        <div className="p-2.5 bg-[#141414] rounded-lg border border-[#262626]">
          <span className="text-[#8A8A8A] block">Proposed Plans Needing Attention</span>
          <span className="text-sm font-semibold text-[#2DD4BF] tabular-nums">
            {scope.affectedProposedAssignmentIds.length}
          </span>
          {scope.affectedProposedAssignmentIds.length > 0 && (
            <span className="text-[10px] text-[#8A8A8A] block truncate">
              {scope.affectedProposedAssignmentIds.join(', ')}
            </span>
          )}
        </div>

        <div className="p-2.5 bg-[#141414] rounded-lg border border-[#262626]">
          <span className="text-[#8A8A8A] block">Committed Missions Requiring Review</span>
          <span className="text-sm font-semibold text-[#FBBF24] tabular-nums">
            {scope.committedAssignmentsRequiringReview.length}
          </span>
          {scope.committedAssignmentsRequiringReview.length > 0 && (
            <span className="text-[10px] text-[#8A8A8A] block truncate">
              {scope.committedAssignmentsRequiringReview.join(', ')}
            </span>
          )}
        </div>
      </div>

      {scope.committedAssignmentsRequiringReview.length > 0 && (
        <div className="p-3 bg-[#FBBF24]/10 border border-[#FBBF24]/30 rounded-lg text-[#FBBF24] flex items-start gap-2">
          <IconInfo className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block">Committed Rescue Missions Impacted</span>
            <span className="text-[#FAFAFA]/85">
              Active committed missions ({scope.committedAssignmentsRequiringReview.join(', ')}) are
              affected by this incident. Human dispatcher intervention is required.
            </span>
          </div>
        </div>
      )}

      {/* Action / Repair Button */}
      <div className="pt-2 flex items-center justify-end">
        {canRequestRepair ? (
          <button
            className="px-4 py-2 rounded-lg bg-[#FAFAFA] text-[#0A0A0A] font-semibold text-xs hover:bg-[#E5E5E5] transition-colors flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            disabled={isRepairing || !scope.repairEligible}
            onClick={onTriggerRepair}
            type="button"
          >
            {isRepairing ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-[#0A0A0A]/30 border-t-[#0A0A0A] rounded-full animate-spin" />
                <span>Requesting Repair...</span>
              </>
            ) : (
              <>
                <IconAssignments className="w-3.5 h-3.5" />
                <span>Request Incremental Repair</span>
              </>
            )}
          </button>
        ) : (
          <span className="text-[11px] font-geist-mono text-[#8A8A8A] px-2">
            Role cannot trigger repairs
          </span>
        )}
      </div>
    </div>
  );
}
