'use client';

import React, { useState, useMemo } from 'react';
import type { SolverPlan } from '@floodrelay/shared';
import type { RepairResult } from '@/lib/api/types';
import {
  computeRepairDiff,
  SIMULATED_BASELINE_PLAN,
  SIMULATED_REPAIR_RESULT,
} from '@/lib/fixtures/repairFixtures';
import { useOperatorAuth } from '@/lib/auth/OperatorAuthContext';
import { hasPermission } from '@/lib/auth/permissions';
import RepairMetrics from './RepairMetrics';
import ChurnSummary from './ChurnSummary';
import ChangedStopList from './ChangedStopList';
import RepairWarnings from './RepairWarnings';
import {
  IconAssignments,
  IconAudit,
  IconCheck,
  IconClose,
  IconInfo,
  IconLock,
} from '../OperatorIcons';

interface RepairComparisonProps {
  baselinePlan?: SolverPlan | null;
  repairResult?: RepairResult | null;
  isSimulated?: boolean;
  isSolverUnavailable?: boolean;
  onCommitLivePlan?: (plan: SolverPlan, notes?: string) => Promise<void>;
  onClose?: () => void;
}

export default function RepairComparison({
  baselinePlan,
  repairResult,
  isSimulated: initialIsSimulated = false,
  isSolverUnavailable = false,
  onCommitLivePlan,
  onClose,
}: RepairComparisonProps) {
  const { operator } = useOperatorAuth();
  const canCommit = hasPermission(operator, 'COMMIT_ASSIGNMENT');

  const [useFixture, setUseFixture] = useState<boolean>(initialIsSimulated);
  const [operatorNotes, setOperatorNotes] = useState<string>('');
  const [isCommitting, setIsCommitting] = useState<boolean>(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [commitSuccess, setCommitSuccess] = useState<boolean>(false);
  const [showCommitModal, setShowCommitModal] = useState<boolean>(false);

  const activeBaseline: SolverPlan | null = useMemo(() => {
    if (useFixture) return SIMULATED_BASELINE_PLAN;
    return baselinePlan || null;
  }, [useFixture, baselinePlan]);

  const activeRepairResult: RepairResult | null = useMemo(() => {
    if (useFixture) return SIMULATED_REPAIR_RESULT;
    return repairResult || null;
  }, [useFixture, repairResult]);

  const activeRepairedPlan: SolverPlan | null = activeRepairResult?.proposedPlan || null;

  const diffAnalysis = useMemo(() => {
    if (!activeBaseline || !activeRepairedPlan) return null;
    return computeRepairDiff(activeBaseline, activeRepairedPlan);
  }, [activeBaseline, activeRepairedPlan]);

  const handleCommit = async () => {
    if (!activeRepairedPlan || !onCommitLivePlan || useFixture || !canCommit) return;

    try {
      setIsCommitting(true);
      setCommitError(null);
      await onCommitLivePlan(activeRepairedPlan, operatorNotes);
      setCommitSuccess(true);
      setShowCommitModal(false);
    } catch (err) {
      const errMsg = (err as Error).message || 'Failed to commit repaired plan';
      if (
        errMsg.includes('409') ||
        errMsg.includes('CONFLICT') ||
        errMsg.includes('ALREADY_COMMITTED')
      ) {
        setCommitError(
          'Version Conflict (409): The baseline plan has been updated by another operator. Please refresh before committing.',
        );
      } else {
        setCommitError(errMsg);
      }
    } finally {
      setIsCommitting(false);
    }
  };

  return (
    <div className="bg-[#141414] rounded-xl border border-[#262626] overflow-hidden shadow-2xl flex flex-col text-[#FAFAFA]">
      <div className="p-4 bg-[#1C1C1C] border-b border-[#262626] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#2DD4BF]/10 border border-[#2DD4BF]/30 text-[#2DD4BF] flex items-center justify-center shrink-0">
            <IconAssignments className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#FAFAFA] flex items-center gap-2">
              Assignment Plan Repair Evaluation
              {useFixture && (
                <span className="px-2 py-0.5 rounded text-[10px] font-geist-mono font-semibold bg-[#FBBF24]/10 text-[#FBBF24] border border-[#FBBF24]/30">
                  SIMULATED FIXTURE
                </span>
              )}
            </h2>
            <p className="text-xs text-[#8A8A8A]">
              Human-in-the-loop comparison of baseline routes against proposed incremental repair
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          {isSolverUnavailable && !useFixture && (
            <button
              onClick={() => setUseFixture(true)}
              className="px-3 py-1.5 rounded-lg bg-[#141414] hover:bg-[#232323] text-[#2DD4BF] border border-[#2DD4BF]/30 text-xs font-medium transition-colors"
              type="button"
            >
              Load Test Fixture
            </button>
          )}

          {useFixture && (
            <button
              onClick={() => setUseFixture(false)}
              className="px-3 py-1.5 rounded-lg bg-[#141414] border border-[#333333] hover:bg-[#232323] text-[#FAFAFA] text-xs font-medium transition-colors"
              type="button"
            >
              Return to Live State
            </button>
          )}

          {onClose && (
            <button
              aria-label="Close comparison drawer"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#8A8A8A] hover:text-[#FAFAFA] hover:bg-[#232323] transition-colors"
              title="Close comparison drawer"
              type="button"
            >
              <IconClose className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {isSolverUnavailable && !useFixture && (
        <div className="bg-[#FBBF24]/10 border-b border-[#FBBF24]/30 p-4 text-xs flex items-start gap-3">
          <IconInfo className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-[#FBBF24]">
              Phase 5 Part 2 Incremental Solver Engine Unavailable (HTTP 503)
            </div>
            <p className="text-[#A3A3A3] leading-relaxed">
              The live replanning solver algorithms are currently undergoing integration. To preview
              the complete Phase 5 Part 3 comparison interface, click{' '}
              <button
                onClick={() => setUseFixture(true)}
                className="underline font-semibold text-[#FAFAFA] hover:text-[#2DD4BF]"
                type="button"
              >
                Load Test Fixture
              </button>
              . Real operational requests and assignments will remain unaltered.
            </p>
          </div>
        </div>
      )}

      {useFixture && (
        <div className="bg-[#38BDF8]/10 border-b border-[#38BDF8]/30 p-3 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#A3A3A3]">
            <IconInfo className="w-4 h-4 text-[#38BDF8] shrink-0" />
            <span>
              <strong className="text-[#FAFAFA]">Deterministic Test Fixture Active:</strong>{' '}
              Synthetic Delhi–Yamuna test scenario for UI validation. Real database commitment is
              strictly locked.
            </span>
          </div>
          <span className="text-[10px] font-geist-mono font-semibold bg-[#1C1C1C] px-2 py-0.5 rounded border border-[#38BDF8]/30 text-[#38BDF8] shrink-0">
            READ-ONLY PREVIEW
          </span>
        </div>
      )}

      {commitSuccess && (
        <div className="bg-[#4ADE80]/10 border-b border-[#4ADE80]/30 p-3 text-xs text-[#4ADE80] flex items-center gap-2">
          <IconCheck className="w-4 h-4" />
          <span>
            Repaired plan successfully committed to operational database! New routes are now active.
          </span>
        </div>
      )}

      {commitError && (
        <div className="bg-[#F87171]/10 border-b border-[#F87171]/30 p-3 text-xs text-[#F87171] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IconInfo className="w-4 h-4" />
            <span>{commitError}</span>
          </div>
          <button
            onClick={() => setCommitError(null)}
            className="text-[#F87171] hover:text-[#FAFAFA]"
            type="button"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="p-4 space-y-4 overflow-y-auto max-h-[calc(100vh-14rem)]">
        {!activeRepairedPlan ? (
          <div className="p-12 text-center text-xs text-[#8A8A8A] space-y-2">
            <p>No repair proposal available to compare.</p>
            {isSolverUnavailable && (
              <button
                onClick={() => setUseFixture(true)}
                className="mt-2 px-3 py-1.5 rounded-lg bg-[#FAFAFA] text-[#0A0A0A] text-xs font-semibold"
                type="button"
              >
                Inspect Simulated Fixture
              </button>
            )}
          </div>
        ) : !activeBaseline ? (
          <div className="p-12 text-center text-xs text-[#8A8A8A] space-y-2">
            <p className="font-semibold text-[#FAFAFA]">
              Baseline Plan Not Available — Cannot compute comparative churn.
            </p>
            <p className="text-[#A3A3A3] max-w-sm mx-auto">
              A baseline operational plan is required to calculate stop differences, passenger
              movement, and schedule churn.
            </p>
          </div>
        ) : !diffAnalysis ? (
          <div className="p-12 text-center text-xs text-[#8A8A8A] space-y-2">
            <p>Plan differential analysis could not be computed.</p>
          </div>
        ) : (
          <>
            <RepairMetrics
              baselineMetrics={activeBaseline.metrics}
              repairedMetrics={activeRepairedPlan.metrics}
              coverageDeltaPercent={diffAnalysis.coverageDeltaPercent}
              travelTimeDeltaMinutes={diffAnalysis.travelTimeDeltaMinutes}
              highPriorityWaitDeltaMinutes={diffAnalysis.highPriorityWaitDeltaMinutes}
              unservedDelta={diffAnalysis.unservedDelta}
            />

            <ChurnSummary
              churnPercent={diffAnalysis.churnPercent}
              movedRequestsCount={diffAnalysis.movedRequestsCount}
              addedStopsCount={diffAnalysis.addedStopsCount}
              removedStopsCount={diffAnalysis.removedStopsCount}
              reassignedStopsCount={diffAnalysis.reassignedStopsCount}
              reorderedStopsCount={diffAnalysis.reorderedStopsCount}
              frozenStopsCount={diffAnalysis.frozenStopsCount}
              unchangedStopsCount={diffAnalysis.unchangedStopsCount}
            />

            <RepairWarnings
              warnings={activeRepairResult?.warnings}
              unservedRequests={activeRepairedPlan.unserved}
            />

            <ChangedStopList stopDiffs={diffAnalysis.stopDiffs} />

            <div className="p-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-[11px] text-[#A3A3A3] flex items-start gap-2">
              <IconAudit className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
              <p>
                <strong className="text-[#FAFAFA]">Decision Support Only:</strong> Authorizing plan
                commitment records decisions in the database. It does not initiate automated
                physical vehicle dispatch.
              </p>
            </div>

            <div className="pt-2 border-t border-[#262626] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="text-xs text-[#8A8A8A]">
                {useFixture ? (
                  <span className="text-[#FBBF24] font-medium">
                    Commitment disabled for test fixture. Live solver integration required for
                    operational dispatch.
                  </span>
                ) : !canCommit ? (
                  <span>
                    Your role ({operator?.role || 'OPERATOR'}) has read-only privileges. Dispatcher
                    or Admin authorization required to commit plans.
                  </span>
                ) : (
                  <span className="text-[#4ADE80] font-medium">
                    Human supervisor verification: Review frozen stops and unserved demand before
                    committing.
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center">
                {onClose && (
                  <button
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-lg bg-[#1C1C1C] border border-[#262626] hover:bg-[#232323] text-xs font-medium text-[#FAFAFA] transition-colors"
                    type="button"
                  >
                    Cancel
                  </button>
                )}

                <button
                  onClick={() => setShowCommitModal(true)}
                  disabled={useFixture || !canCommit || isCommitting}
                  className="px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  type="button"
                  title={
                    useFixture
                      ? 'Commitment disabled for test fixtures'
                      : !canCommit
                        ? 'Dispatcher or Admin authorization required'
                        : 'Commit repaired assignment plan'
                  }
                >
                  <IconCheck className="w-3.5 h-3.5" />
                  <span>Commit Repaired Plan</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {showCommitModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#141414] border border-[#262626] rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#4ADE80]/10 border border-[#4ADE80]/30 text-[#4ADE80] flex items-center justify-center">
                <IconCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#FAFAFA]">Confirm Plan Commitment</h3>
                <p className="text-xs text-[#8A8A8A]">Authorizing operational redeployment</p>
              </div>
            </div>

            <p className="text-xs text-[#A3A3A3] leading-relaxed">
              Committing this plan will freeze scheduled stops, update field vehicle routes, and
              mark associated rescue requests as ASSIGNED.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#FAFAFA]">
                Operator Notes (Optional)
              </label>
              <textarea
                value={operatorNotes}
                onChange={(e) => setOperatorNotes(e.target.value)}
                placeholder="e.g. Approved detour around Old Railway Bridge surge hazard."
                className="w-full h-20 p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs text-[#FAFAFA] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#FAFAFA]/40"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setShowCommitModal(false)}
                disabled={isCommitting}
                className="px-3.5 py-2 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs font-medium text-[#A3A3A3] hover:text-[#FAFAFA]"
                type="button"
              >
                Cancel
              </button>
              <button
                onClick={handleCommit}
                disabled={isCommitting}
                className="px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                type="button"
              >
                {isCommitting ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-[#0A0A0A]/30 border-t-[#0A0A0A] rounded-full animate-spin" />
                    <span>Committing...</span>
                  </>
                ) : (
                  <>
                    <IconLock className="w-3.5 h-3.5" />
                    <span>Confirm &amp; Commit</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
