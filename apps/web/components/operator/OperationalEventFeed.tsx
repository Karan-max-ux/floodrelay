'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { formatRegionTime } from '@/lib/region';
import type { OperationalEvent, AffectedScopeResult, RepairResult } from '@/lib/api/types';
import { apiClient } from '@/lib/api/client';
import { ApiClientError } from '@/lib/api/errors';
import { useOperatorAuth } from '@/lib/auth/OperatorAuthContext';
import { hasPermission } from '@/lib/auth/permissions';
import { OperationalEventCard } from './OperationalEventCard';
import { AffectedScopePanel } from './AffectedScopePanel';
import RepairComparison from './repair/RepairComparison';
import {
  IconAssignments,
  IconChevronRight,
  IconClose,
  IconEvents,
  IconInfo,
  IconUnlock,
} from './OperatorIcons';

export interface OperationalEventFeedProps {
  events: OperationalEvent[];
  isLoading?: boolean;
  onRefresh?: () => void;
  className?: string;
}

export function OperationalEventFeed({
  events,
  isLoading = false,
  onRefresh,
  className = '',
}: OperationalEventFeedProps) {
  const { operator } = useOperatorAuth();
  const [selectedEvent, setSelectedEvent] = useState<OperationalEvent | null>(null);
  const [affectedScope, setAffectedScope] = useState<AffectedScopeResult | null>(null);
  const [isLoadingScope, setIsLoadingScope] = useState<boolean>(false);
  const [scopeError, setScopeError] = useState<string | null>(null);

  const [isRepairing, setIsRepairing] = useState<boolean>(false);
  const [repairResult, setRepairResult] = useState<RepairResult | null>(null);
  const [repairError, setRepairError] = useState<string | null>(null);
  const [isSolverUnavailable, setIsSolverUnavailable] = useState<boolean>(false);
  const [showComparisonModal, setShowComparisonModal] = useState<boolean>(false);

  const [isReopeningZone, setIsReopeningZone] = useState<boolean>(false);
  const [reopenMessage, setReopenMessage] = useState<string | null>(null);
  const [reopenError, setReopenError] = useState<string | null>(null);

  const canRequestRepair = hasPermission(operator, 'REQUEST_REPAIR');
  const canManageRoadZones = hasPermission(operator, 'MANAGE_BLOCKED_ZONES');

  const handleSelectEvent = async (event: OperationalEvent) => {
    setSelectedEvent(event);
    setAffectedScope(null);
    setScopeError(null);
    setRepairResult(null);
    setRepairError(null);
    setReopenMessage(null);
    setReopenError(null);
    setIsLoadingScope(true);

    try {
      const scope = await apiClient.getAffectedScope(event.id);
      setAffectedScope(scope);
    } catch (err) {
      setScopeError((err as Error).message || 'Failed to evaluate affected scope');
    } finally {
      setIsLoadingScope(false);
    }
  };

  const handleTriggerRepair = async (eventId: string) => {
    if (!canRequestRepair) return;
    setIsRepairing(true);
    setRepairError(null);
    setRepairResult(null);

    try {
      const res = await apiClient.requestRepair({ eventId });
      setRepairResult(res);
      setIsSolverUnavailable(false);
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 503) {
        setIsSolverUnavailable(true);
        setRepairError(
          'Phase 5 Part 2 solver engine is currently undergoing integration. Live solver repair proposal calculation is unavailable.',
        );
      } else {
        setRepairError((err as Error).message || 'Failed to trigger plan repair proposal');
      }
    } finally {
      setIsRepairing(false);
    }
  };

  const handleReopenZone = async (zoneId: string) => {
    if (!canManageRoadZones) return;
    setIsReopeningZone(true);
    setReopenMessage(null);
    setReopenError(null);
    try {
      const res = await apiClient.reopenRoadZone(zoneId);
      setReopenMessage(`Road hazard zone "${zoneId}" marked reopened.`);
      void res;
      onRefresh?.();
    } catch (err) {
      setReopenError((err as Error).message || 'Failed to reopen road hazard zone');
    } finally {
      setIsReopeningZone(false);
    }
  };

  return (
    <div className={`space-y-4 ${className}`} data-testid="operational-event-feed">
      {isLoading && events.length === 0 ? (
        <div className="p-10 text-center bg-[#141414] border border-[#262626] rounded-xl">
          <div className="flex items-center justify-center gap-2 text-[#2DD4BF] font-geist-mono text-xs">
            <span className="w-4 h-4 border-2 border-[#262626] border-t-[#2DD4BF] rounded-full animate-spin" />
            <span>Loading operational events from live node...</span>
          </div>
        </div>
      ) : events.length === 0 ? (
        <div className="p-12 text-center bg-[#141414] border border-[#262626] rounded-xl space-y-2">
          <IconEvents className="w-8 h-8 text-[#8A8A8A] mx-auto" />
          <h3 className="font-semibold text-sm text-[#FAFAFA]">No Operational Events</h3>
          <p className="text-xs text-[#8A8A8A] max-w-sm mx-auto">
            No events match the selected criteria. The system continuously logs incoming requests,
            resource changes, and road closures.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {events.map((evt) => (
            <OperationalEventCard
              event={evt}
              isSelected={selectedEvent?.id === evt.id}
              key={evt.id}
              onSelect={handleSelectEvent}
            />
          ))}
        </div>
      )}

      {/* Impact & Scope Modal */}
      {selectedEvent && (
        <div
          aria-labelledby="event-details-title"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 backdrop-blur-xs"
          role="dialog"
        >
          <div className="bg-[#141414] border border-[#262626] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl flex flex-col gap-5 text-[#FAFAFA]">
            <div className="flex items-start justify-between border-b border-[#262626] pb-4">
              <div>
                <span className="text-[10px] font-geist-mono uppercase tracking-wider text-[#2DD4BF]">
                  Operational Event Inspection
                </span>
                <h3
                  className="text-base font-semibold text-[#FAFAFA] mt-0.5"
                  id="event-details-title"
                >
                  {selectedEvent.type}
                </h3>
                <p className="text-xs font-geist-mono text-[#8A8A8A] mt-0.5">
                  Event ID: {selectedEvent.id} · Target: {selectedEvent.entityType} (
                  {selectedEvent.entityId})
                </p>
              </div>
              <button
                className="p-1.5 rounded-md text-[#8A8A8A] hover:text-[#FAFAFA] hover:bg-[#1C1C1C] transition-colors"
                onClick={() => setSelectedEvent(null)}
                title="Close modal"
                aria-label="Close modal"
                type="button"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-[#1C1C1C] border border-[#262626] rounded-xl text-xs font-geist-mono">
              <div>
                <span className="text-[10px] text-[#8A8A8A] block uppercase">Processing</span>
                <span className="font-semibold text-[#FAFAFA]">
                  {selectedEvent.processingStatus || 'RECORDED'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#8A8A8A] block uppercase">Actor</span>
                <span className="font-semibold text-[#FAFAFA]">{selectedEvent.actorType}</span>
              </div>
              <div>
                <span className="text-[10px] text-[#8A8A8A] block uppercase">Recorded At</span>
                <span className="font-semibold text-[#FAFAFA] truncate block tabular-nums">
                  {formatRegionTime(selectedEvent.recordedAt, true)}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#8A8A8A] block uppercase">Correlation</span>
                <span className="font-semibold text-[#FAFAFA] truncate block">
                  {selectedEvent.correlationId || 'N/A'}
                </span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#A3A3A3] uppercase font-geist-mono mb-1.5">
                Event Payload
              </h4>
              <pre className="p-3 bg-[#0A0A0A] border border-[#262626] rounded-xl text-[11px] font-geist-mono text-[#FAFAFA] overflow-x-auto max-h-40">
                {JSON.stringify(selectedEvent.payload, null, 2)}
              </pre>
            </div>

            {selectedEvent.type === 'ROAD_BLOCKED' && canManageRoadZones && (
              <div className="p-3.5 bg-[#1C1C1C] border border-[#262626] rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-[#FAFAFA]">Road Closure Lifecycle Action</div>
                  <div className="text-[11px] text-[#8A8A8A] font-geist-mono">
                    DELETE /operations/road-zones/{selectedEvent.entityId}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isReopeningZone}
                  onClick={() => void handleReopenZone(selectedEvent.entityId)}
                  className="px-3 py-1.5 rounded-md bg-[#2DD4BF]/15 border border-[#2DD4BF]/40 hover:bg-[#2DD4BF]/25 text-[#2DD4BF] font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <IconUnlock className="w-3.5 h-3.5" />
                  <span>{isReopeningZone ? 'Reopening...' : 'Reopen Road Zone'}</span>
                </button>
              </div>
            )}

            {reopenMessage && (
              <div className="p-3 bg-[#4ADE80]/10 border border-[#4ADE80]/30 rounded-lg text-xs text-[#4ADE80]">
                {reopenMessage}
              </div>
            )}
            {reopenError && (
              <div className="p-3 bg-[#F87171]/10 border border-[#F87171]/30 rounded-lg text-xs text-[#F87171]">
                {reopenError}
              </div>
            )}

            {/* Affected Scope Evaluation */}
            <div className="p-4 bg-[#1C1C1C] rounded-xl border border-[#262626] space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[#FAFAFA] uppercase font-geist-mono flex items-center gap-1.5">
                  <IconEvents className="w-3.5 h-3.5 text-[#F87171]" />
                  <span>Evaluated Affected Scope</span>
                </h4>
                {isLoadingScope && (
                  <span className="text-xs text-[#2DD4BF] font-geist-mono flex items-center gap-1.5">
                    <span className="w-3 h-3 border-2 border-[#262626] border-t-[#2DD4BF] rounded-full animate-spin" />
                    <span>Evaluating scope...</span>
                  </span>
                )}
              </div>

              {scopeError && (
                <div className="p-3 bg-[#F87171]/10 border border-[#F87171]/30 rounded-lg text-xs text-[#F87171]">
                  {scopeError}
                </div>
              )}

              {affectedScope && (
                <AffectedScopePanel
                  scope={affectedScope}
                  onTriggerRepair={() => handleTriggerRepair(selectedEvent.id)}
                  isRepairing={isRepairing}
                  canRequestRepair={canRequestRepair}
                />
              )}
            </div>

            {repairError && (
              <div className="p-3.5 bg-[#FBBF24]/10 border border-[#FBBF24]/30 rounded-xl text-xs text-[#FBBF24] flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <IconInfo className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block">Solver Status Notice</span>
                    <span className="text-[#FAFAFA]/85">{repairError}</span>
                  </div>
                </div>
                {isSolverUnavailable && (
                  <div className="pt-1">
                    <button
                      onClick={() => setShowComparisonModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-[#1C1C1C] border border-[#FBBF24]/40 text-[#FBBF24] hover:bg-[#232323] font-medium text-xs transition-colors"
                      type="button"
                    >
                      Preview Simulated Repair Diff &amp; Churn
                    </button>
                  </div>
                )}
              </div>
            )}

            {repairResult && (
              <div className="p-3.5 bg-[#4ADE80]/10 border border-[#4ADE80]/30 rounded-xl text-xs text-[#4ADE80] space-y-2">
                <span className="font-semibold block">Plan Repair Proposal Received:</span>
                <span className="text-[#FAFAFA]/90 font-geist-mono">
                  Status: {repairResult.status}. Unserved requests:{' '}
                  {repairResult.unservedRequestIds.length}.
                </span>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => setShowComparisonModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A] font-semibold text-xs transition-colors"
                    type="button"
                  >
                    <span>Compare Repair Diff</span>
                  </button>
                  <Link
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1C1C1C] border border-[#333333] font-medium text-xs text-[#FAFAFA] hover:bg-[#232323] transition-colors"
                    href="/operator/assignments"
                  >
                    <span>View Assignment Overview</span>
                    <IconChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#262626]">
              <Link
                className="text-xs text-[#2DD4BF] font-medium hover:underline inline-flex items-center gap-1.5"
                href="/operator/assignments"
              >
                <IconAssignments className="w-3.5 h-3.5" />
                <span>Go to Assignment Overview</span>
              </Link>

              <div className="flex items-center gap-2">
                <button
                  className="px-4 py-2 rounded-lg bg-[#1C1C1C] border border-[#262626] text-[#A3A3A3] hover:text-[#FAFAFA] font-medium text-xs transition-colors"
                  onClick={() => setSelectedEvent(null)}
                  type="button"
                >
                  Close
                </button>

                {canRequestRepair ? (
                  <button
                    className="px-4 py-2 rounded-lg bg-[#FAFAFA] text-[#0A0A0A] font-semibold text-xs hover:bg-[#E5E5E5] transition-colors flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                    disabled={isRepairing || !affectedScope?.repairEligible}
                    onClick={() => handleTriggerRepair(selectedEvent.id)}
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
                    Role ({operator?.role || 'OPERATOR'}) cannot trigger repairs
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Repair Comparison Modal */}
      {showComparisonModal && (
        <div
          aria-labelledby="repair-comparison-title"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 backdrop-blur-xs"
          role="dialog"
        >
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto">
            <RepairComparison
              isSolverUnavailable={isSolverUnavailable}
              isSimulated={isSolverUnavailable || !repairResult}
              repairResult={repairResult}
              onClose={() => setShowComparisonModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
