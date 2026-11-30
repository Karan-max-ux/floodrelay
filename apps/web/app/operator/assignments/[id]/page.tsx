'use client';

import { formatRegionDateTime } from '@/lib/region';
import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import StatusBadge from '@/components/ui/StatusBadge';
import { apiClient } from '@/lib/api/client';
import { ApiClientError } from '@/lib/api/errors';
import { useOperatorAuth } from '@/lib/auth/OperatorAuthContext';
import { hasPermission } from '@/lib/auth/permissions';
import type { AssignmentRecord } from '@/lib/api/types';
import RepairComparison from '@/components/operator/repair/RepairComparison';
import {
  formatDistanceKm,
  formatDurationMinutes,
  getRouteDisplayMetrics,
  getRouteSourceLabel,
  summarizeAssignmentRoutes,
} from '@/components/operator/map/routeDisplay';
import {
  IconAssignments,
  IconAudit,
  IconCheck,
  IconClose,
  IconFleet,
  IconInfo,
  IconLock,
  IconUnlock,
  IconSearch,
} from '@/components/operator/OperatorIcons';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function AssignmentReviewPage({ params }: PageProps) {
  const resolvedParams = React.use(params);
  const planId = resolvedParams.id;
  const { operator } = useOperatorAuth();
  const canCommit = hasPermission(operator, 'COMMIT_ASSIGNMENT');

  const [plan, setPlan] = useState<AssignmentRecord | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [showRepairComparison, setShowRepairComparison] = useState<boolean>(false);

  // Interactive checklist states
  const [checklist, setChecklist] = useState({
    draftClearance: false,
    shelterCapacity: false,
    medicalProtocol: false,
  });

  const [showCommitModal, setShowCommitModal] = useState(false);
  const [operatorNotes, setOperatorNotes] = useState('');
  const [isCommitting, setIsCommitting] = useState(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [commitSuccessAlert, setCommitSuccessAlert] = useState<string | null>(null);
  const [freezingStopId, setFreezingStopId] = useState<string | null>(null);
  const [stopModifyError, setStopModifyError] = useState<string | null>(null);

  const fetchAssignment = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await apiClient.getAssignment(planId);
      setPlan(data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.statusCode === 404) {
          setError(`Assignment plan with ID "${planId}" not found in database.`);
        } else {
          setError(err.message);
        }
      } else {
        setError((err as Error).message || 'Failed to load assignment plan.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [planId]);

  useEffect(() => {
    fetchAssignment();
  }, [fetchAssignment]);

  const handleCommitPlan = async () => {
    if (isCommitting || !plan) return;

    try {
      setIsCommitting(true);
      setCommitError(null);

      const opIdentifier = operator?.username || operator?.id || 'OPERATOR';
      const updated = await apiClient.commitAssignment(plan.id, {
        operatorId: opIdentifier,
        notes: operatorNotes.trim() || undefined,
      });

      setPlan(updated);
      setShowCommitModal(false);
      setCommitSuccessAlert(
        `Assignment plan ${plan.id} successfully committed! All route stops are now frozen and requests marked as ASSIGNED.`,
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (
          err.statusCode === 409 ||
          err.code === 'ALREADY_COMMITTED' ||
          err.code === 'VERSION_CONFLICT'
        ) {
          setCommitError(
            'Version Conflict (409): This assignment plan has already been committed or modified by another operator. Please refresh to load the latest state.',
          );
        } else if (err.code === 'REQUEST_ALREADY_ASSIGNED') {
          setCommitError(
            'One or more requests in this plan have already been assigned to another plan. Please generate a fresh proposal.',
          );
        } else if (err.code === 'SIMULATED_RESOURCE_FORBIDDEN') {
          setCommitError(
            'Operational Commitment Forbidden (409): Cannot commit an assignment plan containing simulated resources in operational dispatch mode. Ensure all plan assets are authentic registered operational vehicles.',
          );
        } else if (err.code === 'SIMULATED_REQUEST_FORBIDDEN') {
          setCommitError(
            'Operational Commitment Forbidden (409): Cannot commit an assignment plan containing simulated requests in operational dispatch mode. Operational plans must serve authentic reported requests.',
          );
        } else if (err.code === 'SIMULATED_SHELTER_FORBIDDEN') {
          setCommitError(
            'Operational Commitment Forbidden (409): Cannot commit an assignment plan containing simulated destination shelters in operational dispatch mode. Ensure all drop-off destinations are authentic registered emergency shelters.',
          );
        } else if (err.code === 'SHELTER_UNAVAILABLE') {
          setCommitError(`Shelter Unavailable (409): ${err.message}`);
        } else if (err.code === 'SHELTER_NOT_FOUND') {
          setCommitError(`Shelter Not Found (409): ${err.message}`);
        } else if (err.code === 'SHELTER_CAPACITY_EXCEEDED') {
          setCommitError(`Shelter Capacity Exceeded (409): ${err.message}`);
        } else if (err.code === 'RESOURCE_UNAVAILABLE') {
          setCommitError(`Resource Unavailable (409): ${err.message}`);
        } else if (err.code === 'RESOURCE_NOT_FOUND') {
          setCommitError(`Resource Not Found (409): ${err.message}`);
        } else {
          setCommitError(err.message);
        }
      } else {
        setCommitError((err as Error).message || 'Failed to commit assignment plan.');
      }
    } finally {
      setIsCommitting(false);
    }
  };

  const handleToggleStopFreeze = async (stopId: string, nextFrozen: boolean) => {
    if (!plan || plan.status !== 'PROPOSED' || !canCommit) return;
    setFreezingStopId(stopId);
    setStopModifyError(null);
    try {
      const opIdentifier = operator?.username || operator?.id || 'OPERATOR';
      await apiClient.modifyStop(plan.id, stopId, { isFrozen: nextFrozen }, opIdentifier);
      await fetchAssignment();
    } catch (err) {
      setStopModifyError((err as Error).message || 'Failed to update stop freeze state.');
    } finally {
      setFreezingStopId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto p-12 text-center space-y-3">
        <div className="w-8 h-8 border-2 border-[#262626] border-t-[#2DD4BF] rounded-full animate-spin mx-auto" />
        <h2 className="text-sm font-semibold text-[#FAFAFA] font-geist-mono">
          Loading Assignment Plan {planId}...
        </h2>
        <p className="text-xs text-[#8A8A8A]">Querying PostgreSQL/PostGIS database</p>
      </div>
    );
  }

  if (error || !plan) {
    return (
      <div className="max-w-3xl mx-auto p-8 text-center space-y-4">
        <div className="h-14 w-14 bg-[#F87171]/10 border border-[#F87171]/30 text-[#F87171] rounded-full flex items-center justify-center mx-auto">
          <IconSearch className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-semibold text-[#FAFAFA]">Assignment Plan Not Found</h1>
        <p className="text-xs text-[#A3A3A3]">
          {error || `The requested plan ID "${planId}" does not exist in the database.`}
        </p>
        <div className="pt-2">
          <Link
            href="/operator/assignments"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1C1C1C] border border-[#333333] hover:bg-[#232323] text-[#FAFAFA] text-xs font-medium rounded-lg transition-colors"
          >
            <span>Return to Assignments List</span>
          </Link>
        </div>
      </div>
    );
  }

  const isProposed = plan.status === 'PROPOSED';
  const isSimulatedPlan =
    plan.provenance === 'SIMULATED' ||
    plan.provenance === 'MIXED' ||
    Boolean(plan.hasSimulatedResources) ||
    Boolean(plan.hasSimulatedRequests) ||
    Boolean(plan.hasSimulatedShelters) ||
    Boolean(plan.hasUnresolvedProvenance);

  const allChecked =
    checklist.draftClearance && checklist.shelterCapacity && checklist.medicalProtocol;
  const canCommitPlan = isProposed && allChecked && canCommit && !isSimulatedPlan;
  const routes = plan.routes || [];
  const unserved = plan.unserved || [];

  const createdDate = new Date(plan.created_at ?? plan.createdAt);
  const formattedCreated = !isNaN(createdDate.getTime())
    ? formatRegionDateTime(createdDate)
    : 'Unknown';

  const committedDate = plan.committed_at ?? plan.committedAt;
  const formattedCommitted = committedDate ? formatRegionDateTime(committedDate) : null;

  return (
    <div className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Banner Notice */}
      <div className="bg-[#141414] text-[#FAFAFA] rounded-xl p-3.5 sm:p-4 border border-[#262626] flex items-start gap-3">
        <IconAudit className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
        <div className="text-xs">
          <span className="font-semibold text-[#2DD4BF]">
            Human-Supervised Plan Authorization &amp; Commitment
          </span>
          <p className="text-[#A3A3A3] mt-0.5 leading-relaxed">
            Connected to PostgreSQL/PostGIS backend. Committing records an operator-approved
            assignment plan in the database.
            <strong className="text-[#FBBF24]">
              {' '}
              Committing records the decision; it does not dispatch physical crews or boats.
            </strong>
          </p>
        </div>
      </div>

      {commitSuccessAlert && (
        <div className="p-4 bg-[#4ADE80]/10 border border-[#4ADE80]/30 rounded-xl flex items-center justify-between gap-3 text-xs text-[#4ADE80]">
          <div className="flex items-center gap-2">
            <IconCheck className="w-4 h-4 shrink-0" />
            <span className="font-semibold">{commitSuccessAlert}</span>
          </div>
          <button
            type="button"
            onClick={() => setCommitSuccessAlert(null)}
            className="text-[#4ADE80] hover:text-[#FAFAFA] p-1"
            aria-label="Dismiss alert"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>
      )}

      {stopModifyError && (
        <div className="p-3.5 bg-[#F87171]/10 border border-[#F87171]/30 rounded-xl text-xs text-[#F87171] flex items-center justify-between gap-2">
          <span>{stopModifyError}</span>
          <button
            type="button"
            onClick={() => setStopModifyError(null)}
            className="text-[#F87171] hover:text-[#FAFAFA]"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Link
            href="/operator/assignments"
            className="text-[#2DD4BF] hover:underline font-medium transition-colors"
          >
            Assignments List
          </Link>
          <span className="text-[#525252]">/</span>
          <span className="text-[#A3A3A3] font-geist-mono">{plan.id}</span>
          <span className="text-[#525252]">/</span>
          <span className="font-semibold text-[#FAFAFA]">Plan Review &amp; Commitment</span>
        </div>
        <div className="text-[#8A8A8A] font-geist-mono text-[11px]">
          Operator Session:{' '}
          <span className="font-semibold text-[#FAFAFA]">
            {operator?.username || 'Authenticated'}
          </span>
        </div>
      </div>

      {/* Proposal Banner & Primary Action Header */}
      <section className="bg-[#141414] border border-[#262626] rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <StatusBadge status={plan.status} />
              <span className="text-xs font-geist-mono text-[#A3A3A3] bg-[#1C1C1C] px-2 py-0.5 rounded border border-[#262626]">
                Created: {formattedCreated}
              </span>
              <span className="text-xs font-geist-mono text-[#A3A3A3] bg-[#1C1C1C] px-2 py-0.5 rounded border border-[#262626]">
                Scenario: {plan.scenario_id ?? plan.scenarioId ?? 'scenario-delhi-yamuna-demo'}
              </span>
              {isSimulatedPlan ? (
                <span className="text-xs font-geist-mono font-semibold text-[#FBBF24] bg-[#FBBF24]/10 px-2 py-0.5 rounded border border-[#FBBF24]/30">
                  {plan.provenance === 'MIXED' ? 'MIXED PROVENANCE' : 'SIMULATED PLAN'}
                </span>
              ) : (
                <span className="text-xs font-geist-mono font-semibold text-[#4ADE80] bg-[#4ADE80]/10 px-2 py-0.5 rounded border border-[#4ADE80]/30">
                  REAL FLEET PLAN
                </span>
              )}
              {plan.committed_by && (
                <span className="text-xs font-geist-mono text-[#4ADE80] bg-[#4ADE80]/10 px-2 py-0.5 rounded border border-[#4ADE80]/30 font-medium">
                  Committed by: {plan.committed_by} ({formattedCommitted})
                </span>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-semibold text-[#FAFAFA] tracking-tight font-geist-mono">
              {plan.id}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/operator/assignments"
              className="h-9 px-3 rounded-md bg-[#1C1C1C] border border-[#262626] text-[#FAFAFA] hover:bg-[#232323] text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <span>All Plans</span>
            </Link>

            <button
              type="button"
              onClick={() => setShowRepairComparison(!showRepairComparison)}
              className="h-9 px-3 rounded-md bg-[#1C1C1C] border border-[#2DD4BF]/40 text-[#2DD4BF] hover:bg-[#2DD4BF]/10 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <IconAssignments className="w-3.5 h-3.5" />
              <span>{showRepairComparison ? 'Hide Repair Comparison' : 'Compare Repair Plan'}</span>
            </button>

            {isProposed ? (
              <button
                type="button"
                disabled={!canCommitPlan}
                onClick={() => {
                  setCommitError(null);
                  setShowCommitModal(true);
                }}
                title={
                  !canCommit
                    ? 'Dispatcher or Admin authorization required to commit assignment plans'
                    : isSimulatedPlan
                      ? 'Operational commitment is disabled for plans incorporating simulated assets, synthetic requests, or test shelters'
                      : !allChecked
                        ? 'Complete all safety checklist items before committing'
                        : 'Commit assignment plan'
                }
                className={`h-9 px-4 rounded-md text-xs font-semibold transition-all flex items-center gap-2 ${
                  canCommitPlan
                    ? 'bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A]'
                    : 'bg-[#1C1C1C] text-[#8A8A8A] border border-[#262626] cursor-not-allowed'
                }`}
              >
                <IconUnlock className="w-3.5 h-3.5" />
                <span>Commit Assignment Plan</span>
              </button>
            ) : (
              <div className="h-9 px-4 rounded-md bg-[#4ADE80]/10 text-[#4ADE80] border border-[#4ADE80]/30 text-xs font-semibold flex items-center gap-1.5">
                <IconCheck className="w-3.5 h-3.5" />
                <span>Plan Committed &amp; Frozen</span>
              </div>
            )}
          </div>
        </div>

        {/* Simulation / Reference Plan Warning */}
        {isSimulatedPlan && (
          <div className="bg-[#FBBF24]/10 border-l-4 border-[#FBBF24] rounded-r-lg p-3 sm:p-4 flex items-start gap-3">
            <IconInfo className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
            <div className="flex-1 text-xs">
              <div className="font-semibold text-[#FBBF24] flex items-center gap-2">
                <span>Simulation / Reference Plan</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-geist-mono bg-[#1C1C1C] text-[#FBBF24] border border-[#FBBF24]/30">
                  {plan.provenance ?? 'SIMULATED'}
                </span>
              </div>
              <p className="text-[#A3A3A3] mt-1 leading-relaxed">
                This plan incorporates simulated assets, synthetic requests, or test destination
                shelters. Operational commitment is disabled to prevent simulated data from
                contaminating live mission dispatch state.
              </p>
            </div>
          </div>
        )}

        {/* Human-in-the-Loop Safeguard Notice */}
        <div className="bg-[#1C1C1C] border-l-4 border-[#2DD4BF] rounded-r-lg p-3 sm:p-4 flex items-start gap-3">
          <IconAudit className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <div className="font-semibold text-[#FAFAFA] flex items-center gap-2">
              <span>Human-in-the-Loop Supervisory Protocol</span>
              <span className="font-geist-mono text-[#8A8A8A] font-normal">
                (Operator Safety Verification Protocol)
              </span>
            </div>
            <p className="text-[#A3A3A3] mt-1 leading-relaxed">
              {isProposed ? (
                <>
                  This proposed plan is generated by the VRP solver and requires human verification
                  prior to database commitment. Complete the safety checklist below and click{' '}
                  <strong className="text-[#FAFAFA]">Commit Assignment Plan</strong> to freeze all
                  stops and mark requests as ASSIGNED.
                </>
              ) : (
                <>
                  This plan is <strong className="text-[#4ADE80]">COMMITTED</strong>. All stops are
                  frozen against modification in PostgreSQL. Request records have been locked into
                  ASSIGNED status.
                </>
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Repair Comparison Section */}
      {showRepairComparison && (
        <section>
          <RepairComparison
            baselinePlan={
              plan
                ? {
                    scenarioId: plan.scenario_id ?? plan.scenarioId ?? 'baseline',
                    calculatedAt: plan.created_at ?? plan.createdAt,
                    routes: plan.routes || [],
                    unserved: plan.unserved || [],
                    metrics: plan.metrics || {
                      coveragePercent: 80,
                      totalTravelTimeMinutes: 100,
                      totalTravelDistanceKm: 30,
                      highPriorityWaitTimeMinutes: 20,
                      solveDurationMs: 300,
                      servedRequestsCount: (plan.routes || []).reduce(
                        (acc, r) => acc + (r.servedRequestIds?.length || 0),
                        0,
                      ),
                      unservedRequestsCount: (plan.unserved || []).length,
                    },
                  }
                : null
            }
            isSolverUnavailable={true}
            isSimulated={true}
            onClose={() => setShowRepairComparison(false)}
          />
        </section>
      )}

      {/* Two-Column Detailed Review Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Vehicle Routes & Manifest */}
        <div className="xl:col-span-7 space-y-6">
          {routes.length === 0 ? (
            <div className="bg-[#141414] border border-[#262626] rounded-xl p-8 text-center space-y-2">
              <IconFleet className="w-7 h-7 text-[#8A8A8A] mx-auto" />
              <h3 className="text-sm font-semibold text-[#FAFAFA]">No Vehicle Routes Generated</h3>
              <p className="text-xs text-[#8A8A8A]">
                The solver did not generate any vehicle routes for this plan.
              </p>
            </div>
          ) : (
            routes.map((route, routeIdx) => {
              const routeMetrics = getRouteDisplayMetrics(route);
              const sourceBadgeClass =
                routeMetrics.source === 'OSRM'
                  ? 'bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/30'
                  : routeMetrics.source === 'MIXED'
                    ? 'bg-[#2DD4BF]/10 text-[#2DD4BF] border-[#2DD4BF]/30'
                    : 'bg-[#1C1C1C] text-[#A3A3A3] border-[#333333]';

              return (
                <article
                  key={route.resourceId || routeIdx}
                  className="bg-[#141414] border border-[#262626] rounded-xl overflow-hidden"
                >
                  <div className="bg-[#1C1C1C] border-b border-[#262626] px-4 sm:px-6 py-3 flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <span className="p-1.5 rounded-md bg-[#141414] border border-[#262626] text-[#2DD4BF]">
                        <IconFleet className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-sm font-semibold text-[#FAFAFA]">
                            Craft: {route.resourceId}
                          </h2>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-geist-mono bg-[#2DD4BF]/10 text-[#2DD4BF] border border-[#2DD4BF]/30">
                            Route #{routeIdx + 1}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-geist-mono border ${sourceBadgeClass}`}
                          >
                            {getRouteSourceLabel(routeMetrics.source)}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#8A8A8A] font-geist-mono mt-0.5 tabular-nums">
                          {routeMetrics.pickupsCount} Pickups · {routeMetrics.dropoffsCount}{' '}
                          Drop-offs · {routeMetrics.stopsCount} Total Stops
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-right">
                      <div>
                        <div className="text-[10px] text-[#8A8A8A] uppercase font-geist-mono tracking-wider">
                          Distance
                        </div>
                        <div className="text-xs font-semibold text-[#FAFAFA] font-geist-mono tabular-nums">
                          {formatDistanceKm(routeMetrics.distanceKm)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-[#8A8A8A] uppercase font-geist-mono tracking-wider">
                          Est. Duration
                        </div>
                        <div className="text-xs font-semibold text-[#FAFAFA] font-geist-mono tabular-nums">
                          {formatDurationMinutes(routeMetrics.durationMinutes)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Ordered Route Stops Timeline */}
                  <div className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-[#262626] pb-2">
                      <span className="text-xs uppercase font-geist-mono tracking-wider text-[#8A8A8A]">
                        Ordered Navigation Sequence
                      </span>
                      <span className="text-xs font-geist-mono text-[#2DD4BF]">
                        Sequential Solution
                      </span>
                    </div>

                    <div className="relative pl-6 space-y-3 before:absolute before:left-[11px] before:top-2 before:bottom-3 before:w-0.5 before:bg-[#262626]">
                      {route.stops.map((stop) => {
                        const isDepot = stop.type === 'DEPOT';
                        const isPickup = stop.type === 'PICKUP';
                        const isDropoff = stop.type === 'DROPOFF';
                        const stopRecordId = (stop as typeof stop & { id?: string }).id;

                        let badgeColor = 'bg-[#1C1C1C] text-[#A3A3A3] border-[#333333]';
                        if (isPickup)
                          badgeColor = 'bg-[#2DD4BF]/10 text-[#2DD4BF] border-[#2DD4BF]/30';
                        if (isDropoff)
                          badgeColor = 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30';

                        let ringColor = 'bg-[#333333] text-[#FAFAFA]';
                        if (isPickup) ringColor = 'bg-[#2DD4BF] text-[#0A0A0A]';
                        if (isDropoff) ringColor = 'bg-[#4ADE80] text-[#0A0A0A]';

                        return (
                          <div
                            key={`${stop.targetId}-${stop.stopNumber}`}
                            className="relative flex items-start gap-3"
                          >
                            <div
                              className={`absolute -left-6 mt-1 w-5 h-5 rounded-full ${ringColor} flex items-center justify-center text-[10px] font-geist-mono font-bold ring-4 ring-[#141414]`}
                            >
                              {stop.stopNumber}
                            </div>
                            <div className="flex-1 rounded-lg p-3 border border-[#262626] bg-[#1C1C1C]/70 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-geist-mono font-semibold text-[#8A8A8A] tabular-nums">
                                    [+{Math.round(stop.estimatedArrivalMinutes)}m]
                                  </span>
                                  <span className="font-semibold text-[#FAFAFA]">
                                    {isDepot && `Depot: ${stop.targetId || 'Launch Point'}`}
                                    {isPickup && `Pickup: Request #${stop.targetId}`}
                                    {isDropoff && `Shelter: ${stop.targetId || 'Safe Shelter'}`}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.2 rounded text-[10px] font-geist-mono border ${badgeColor}`}
                                  >
                                    {stop.type}
                                  </span>
                                  {stop.isFrozen && (
                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-geist-mono bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/30 font-medium inline-flex items-center gap-1">
                                      <IconLock className="w-3 h-3" />
                                      Frozen
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2.5 text-[11px] font-geist-mono tabular-nums">
                                  {stop.passengersPickedUp > 0 && (
                                    <span className="font-semibold text-[#2DD4BF]">
                                      +{stop.passengersPickedUp} pax
                                    </span>
                                  )}
                                  {stop.passengersDroppedOff > 0 && (
                                    <span className="font-semibold text-[#4ADE80]">
                                      -{stop.passengersDroppedOff} pax safe
                                    </span>
                                  )}
                                  {isProposed && canCommit && stopRecordId && (
                                    <button
                                      type="button"
                                      disabled={freezingStopId === stopRecordId}
                                      onClick={() =>
                                        void handleToggleStopFreeze(stopRecordId, !stop.isFrozen)
                                      }
                                      className="px-2 py-0.5 rounded bg-[#141414] border border-[#333333] hover:bg-[#232323] text-[#A3A3A3] hover:text-[#FAFAFA] text-[10px] font-geist transition-colors disabled:opacity-50"
                                    >
                                      {freezingStopId === stopRecordId
                                        ? 'Saving...'
                                        : stop.isFrozen
                                          ? 'Unfreeze Stop'
                                          : 'Freeze Stop'}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })
          )}

          {/* Unserved Incidents Warning Box */}
          {unserved.length > 0 ? (
            <div className="bg-[#FBBF24]/10 border border-[#FBBF24]/30 rounded-xl p-4 flex items-start gap-3">
              <IconInfo className="w-5 h-5 text-[#FBBF24] shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold text-[#FBBF24] text-sm">
                    {unserved.length} Request(s) Excluded by Solver: Resource Scaling Required
                  </h4>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#1C1C1C] text-[#FBBF24] border border-[#FBBF24]/30 uppercase font-geist-mono">
                    Attention
                  </span>
                </div>
                <p className="text-[#A3A3A3] leading-relaxed">
                  The automated VRP algorithm excluded these locations due to craft capacity, shift
                  limits, or boundary constraints. These cases remain in the pending intake queue:
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                  {unserved.map((item, idx) => (
                    <div
                      key={item.requestId || idx}
                      className="bg-[#141414] border border-[#262626] rounded-lg p-2.5 text-[#FAFAFA]"
                    >
                      <span className="font-semibold font-geist-mono">#{item.requestId}</span> —{' '}
                      <span className="text-[#FBBF24] font-medium">{item.reason}</span>
                      {item.details && (
                        <div className="text-[11px] text-[#8A8A8A] mt-0.5">{item.details}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#4ADE80]/10 border border-[#4ADE80]/30 rounded-xl p-4 flex items-center gap-3 text-xs text-[#4ADE80]">
              <IconCheck className="w-5 h-5 shrink-0" />
              <div>
                <span className="font-semibold">Optimal Feasibility: Zero Unserved Requests</span>
                <p className="text-[#A3A3A3] mt-0.5">
                  All eligible pending requests were successfully allocated across the fleet within
                  craft capacity and shift time constraints.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Topology Map, Checklist, Commit Trigger */}
        <div className="xl:col-span-5 space-y-6">
          {/* Geospatial Routing Topology Panel */}
          <div className="bg-[#141414] border border-[#262626] rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 bg-[#1C1C1C] border-b border-[#262626] flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-[#FAFAFA]">
                <span>Tactical Topology</span>
              </div>
              <span className="text-[11px] font-geist-mono text-[#4ADE80] font-medium flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80]" /> Plan Solution
              </span>
            </div>

            <div className="relative w-full h-64 bg-[#0A0A0A] overflow-hidden">
              <svg className="w-full h-full pointer-events-none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <pattern id="tacticalGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path
                      d="M 20 0 L 0 0 0 20"
                      fill="none"
                      stroke="rgba(255, 255, 255, 0.05)"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#tacticalGrid)" />
                <path
                  d="M -20,160 C 120,150 220,190 320,170 C 420,150 520,170 600,150"
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth="12"
                  opacity="0.7"
                />
                <polyline
                  points="60,170 140,150 220,130 360,80"
                  fill="none"
                  stroke="#2DD4BF"
                  strokeWidth="2.5"
                  strokeDasharray="4,4"
                />
                <circle cx="60" cy="170" r="5" fill="#525252" stroke="#FAFAFA" strokeWidth="1.5" />
                <circle cx="140" cy="150" r="6" fill="#F87171" stroke="#FAFAFA" strokeWidth="1.5" />
                <circle cx="220" cy="130" r="6" fill="#FB923C" stroke="#FAFAFA" strokeWidth="1.5" />
                <circle cx="360" cy="80" r="7" fill="#4ADE80" stroke="#FAFAFA" strokeWidth="1.5" />
              </svg>

              <div className="absolute inset-0 p-3 flex flex-col justify-between pointer-events-none text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="bg-[#141414]/90 text-[#2DD4BF] font-geist-mono text-[10px] px-2 py-0.5 rounded border border-[#262626]">
                    Plan: {plan.id}
                  </span>
                  <span className="bg-[#141414]/90 text-[#A3A3A3] font-geist-mono text-[10px] px-2 py-0.5 rounded border border-[#262626]">
                    Status: {plan.status}
                  </span>
                </div>
                <div className="bg-[#141414]/95 text-[#FAFAFA] border border-[#262626] p-2.5 rounded-lg text-[11px] font-geist-mono max-w-[340px]">
                  {(() => {
                    const summary = summarizeAssignmentRoutes(routes);
                    const totalKm =
                      summary.totalDistanceKm > 0
                        ? summary.totalDistanceKm
                        : (plan.metrics?.totalTravelDistanceKm ?? 0);
                    return (
                      <>
                        <div className="font-semibold text-[#2DD4BF]">
                          {routes.length} Route(s) · {plan.metrics?.servedRequestsCount ?? 0}{' '}
                          Requests Allocated ({getRouteSourceLabel(summary.overallSource)})
                        </div>
                        <div className="text-[10px] text-[#8A8A8A] tabular-nums mt-0.5">
                          Dist: {formatDistanceKm(totalKm)} | Travel: ~
                          {Math.round(
                            plan.metrics?.totalTravelTimeMinutes ?? summary.totalDurationMinutes,
                          )}
                          m | Wait: ~{Math.round(plan.metrics?.highPriorityWaitTimeMinutes ?? 0)}m
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>

            <div className="p-2.5 bg-[#1C1C1C] border-t border-[#262626] flex items-center justify-around text-[11px] font-geist-mono text-[#A3A3A3]">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#8A8A8A] inline-block" /> Depot
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#2DD4BF] inline-block" /> Pickups
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#4ADE80] inline-block" /> Shelters
              </span>
            </div>
          </div>

          {/* Safety & Conflict Checklist */}
          <section className="bg-[#141414] border border-[#262626] rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#262626] pb-2.5">
              <div className="flex items-center gap-2">
                <IconAudit className="w-4 h-4 text-[#2DD4BF]" />
                <h3 className="text-sm font-semibold text-[#FAFAFA]">
                  Safety &amp; Conflict Checklist
                </h3>
              </div>
              <span className="text-[10px] font-geist-mono text-[#2DD4BF] bg-[#2DD4BF]/10 border border-[#2DD4BF]/30 px-2 py-0.5 rounded uppercase">
                Required Verification
              </span>
            </div>

            <p className="text-xs text-[#A3A3A3]">
              Each operational constraint must be acknowledged by the operator before committing the
              assignment plan to the database:
            </p>

            <div className="space-y-2 pt-1 text-xs">
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626] cursor-pointer hover:bg-[#232323] transition-colors">
                <input
                  type="checkbox"
                  disabled={!isProposed}
                  checked={checklist.draftClearance || !isProposed}
                  onChange={(e) =>
                    setChecklist((prev) => ({ ...prev, draftClearance: e.target.checked }))
                  }
                  className="mt-0.5 rounded accent-[#2DD4BF] cursor-pointer"
                />
                <div>
                  <span className="font-semibold text-[#FAFAFA]">
                    Craft draft clearances and navigational water depth verified
                  </span>
                  <p className="text-[11px] text-[#8A8A8A] mt-0.5">
                    Confirmed safe channel access along allocated pickup and offload paths.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626] cursor-pointer hover:bg-[#232323] transition-colors">
                <input
                  type="checkbox"
                  disabled={!isProposed}
                  checked={checklist.shelterCapacity || !isProposed}
                  onChange={(e) =>
                    setChecklist((prev) => ({ ...prev, shelterCapacity: e.target.checked }))
                  }
                  className="mt-0.5 rounded accent-[#2DD4BF] cursor-pointer"
                />
                <div>
                  <span className="font-semibold text-[#FAFAFA]">
                    Receiving shelter intake capacity and staffing confirmed
                  </span>
                  <p className="text-[11px] text-[#8A8A8A] mt-0.5">
                    Shelter liaison verified capacity to receive planned incoming evacuees.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626] cursor-pointer hover:bg-[#232323] transition-colors">
                <input
                  type="checkbox"
                  disabled={!isProposed}
                  checked={checklist.medicalProtocol || !isProposed}
                  onChange={(e) =>
                    setChecklist((prev) => ({ ...prev, medicalProtocol: e.target.checked }))
                  }
                  className="mt-0.5 rounded accent-[#2DD4BF] cursor-pointer"
                />
                <div>
                  <span className="font-semibold text-[#FAFAFA]">
                    Special medical assistance &amp; oxygen protocols verified
                  </span>
                  <p className="text-[11px] text-[#8A8A8A] mt-0.5">
                    Critical medical needs matched with appropriate craft equipment and paramedic
                    crews.
                  </p>
                </div>
              </label>
            </div>
          </section>

          {/* Pre-Commit Authorization Box */}
          <section className="bg-[#141414] border border-[#2DD4BF]/50 rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2.5 border-b border-[#262626] pb-2.5">
              <span className="p-1.5 rounded-md bg-[#2DD4BF]/10 border border-[#2DD4BF]/30 text-[#2DD4BF]">
                <IconLock className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[#FAFAFA]">
                  {isProposed ? 'Commit Plan to Database' : 'Plan Committed'}
                </h3>
                <p className="text-[11px] text-[#8A8A8A] font-geist-mono">
                  {isProposed
                    ? 'Irrevocable database commit & freeze'
                    : 'Stored & Frozen in PostGIS'}
                </p>
              </div>
            </div>

            <div className="text-xs text-[#A3A3A3] bg-[#1C1C1C] p-3 rounded-lg border border-[#262626] leading-relaxed">
              {isProposed ? (
                <>
                  Committing will record this assignment plan in PostgreSQL, freeze all route stops,
                  lock assigned requests to <strong className="text-[#FAFAFA]">ASSIGNED</strong>,
                  and generate an audit log entry.
                </>
              ) : (
                <>
                  This plan is committed. Recorded by{' '}
                  <strong className="text-[#FAFAFA]">{plan.committed_by || 'Operator'}</strong> at{' '}
                  {formattedCommitted}.
                </>
              )}
            </div>

            {isProposed ? (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={!canCommitPlan}
                  onClick={() => {
                    setCommitError(null);
                    setShowCommitModal(true);
                  }}
                  className={`w-full h-10 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 ${
                    canCommitPlan
                      ? 'bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A]'
                      : 'bg-[#1C1C1C] text-[#8A8A8A] border border-[#262626] cursor-not-allowed'
                  }`}
                >
                  <IconUnlock className="w-3.5 h-3.5" />
                  <span>Confirm &amp; Commit Assignment Plan</span>
                </button>
                {!allChecked && (
                  <p className="text-[11px] text-[#FBBF24] text-center font-medium">
                    Acknowledge all 3 checklist safety items before committing.
                  </p>
                )}
              </div>
            ) : (
              <div className="p-3 bg-[#4ADE80]/10 border border-[#4ADE80]/30 rounded-lg text-center space-y-1">
                <div className="text-xs font-semibold text-[#4ADE80] flex items-center justify-center gap-1.5">
                  <IconCheck className="w-4 h-4" />
                  <span>Plan Committed &amp; Frozen</span>
                </div>
                <p className="text-[11px] text-[#A3A3A3] font-geist-mono">
                  PostGIS state verified at {formattedCommitted}
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Real Commit Confirmation Modal */}
      {showCommitModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#141414] rounded-xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-[#262626] text-[#FAFAFA]">
            <div className="flex items-center gap-3 border-b border-[#262626] pb-3">
              <div className="w-9 h-9 rounded-lg bg-[#2DD4BF]/10 border border-[#2DD4BF]/30 flex items-center justify-center">
                <IconAudit className="w-5 h-5 text-[#2DD4BF]" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#FAFAFA]">Commit Assignment Plan</h3>
                <p className="text-xs text-[#8A8A8A] font-geist-mono">Plan ID: {plan.id}</p>
              </div>
            </div>

            {commitError && (
              <div className="p-3 bg-[#F87171]/10 border border-[#F87171]/30 rounded-lg text-xs text-[#F87171] flex items-start gap-2">
                <IconInfo className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Commit Failed: </span>
                  {commitError}
                </div>
              </div>
            )}

            <div className="p-3.5 bg-[#FBBF24]/10 border border-[#FBBF24]/30 rounded-lg text-xs space-y-2">
              <p className="font-semibold flex items-center gap-1.5 text-[#FBBF24]">
                <IconInfo className="w-4 h-4" />
                Operational Notice: Decision Record Commitment
              </p>
              <p className="leading-relaxed text-[#A3A3A3]">
                Committing records this assignment as an operator-approved decision plan in
                PostgreSQL. All {routes.length} vehicle route stops will be permanently frozen and
                assigned requests will transition to ASSIGNED status.
              </p>
              <p className="text-[#FAFAFA] font-medium text-[11px]">
                * Committing records the administrative allocation decision. It does NOT
                automatically dispatch physical rescue crews or launch boats.
              </p>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="operator-notes"
                className="block text-xs font-medium text-[#A3A3A3] font-geist-mono"
              >
                Operator Audit Notes (Optional)
              </label>
              <textarea
                id="operator-notes"
                rows={2}
                value={operatorNotes}
                onChange={(e) => setOperatorNotes(e.target.value)}
                placeholder="e.g. Verified water depths and shelter staffing for Yamuna Sector"
                className="w-full rounded-lg border border-[#262626] bg-[#1C1C1C] p-2.5 text-xs text-[#FAFAFA] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#FAFAFA]/40"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#262626]">
              <button
                type="button"
                onClick={() => setShowCommitModal(false)}
                disabled={isCommitting}
                className="px-4 py-2 bg-[#1C1C1C] border border-[#262626] hover:bg-[#232323] text-[#A3A3A3] hover:text-[#FAFAFA] text-xs font-medium rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCommitPlan}
                disabled={isCommitting}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  isCommitting
                    ? 'bg-[#1C1C1C] text-[#8A8A8A] border border-[#262626] cursor-not-allowed'
                    : 'bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A]'
                }`}
              >
                {isCommitting ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-[#8A8A8A] border-t-transparent rounded-full animate-spin" />
                    <span>Committing Transaction...</span>
                  </>
                ) : (
                  <>
                    <IconLock className="w-3.5 h-3.5" />
                    <span>Confirm &amp; Commit Plan</span>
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
