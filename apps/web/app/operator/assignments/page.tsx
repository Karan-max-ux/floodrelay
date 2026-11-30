'use client';

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { formatRegionDateTime } from '@/lib/region';
import StatusBadge from '@/components/ui/StatusBadge';
import { UrgencyBadge } from '@/components/ui/UrgencyBadge';
import { apiClient } from '@/lib/api/client';
import { ApiClientError } from '@/lib/api/errors';
import type { AssignmentRecord, ProposeAssignmentInput } from '@/lib/api/types';
import {
  IconAssignments,
  IconAudit,
  IconCheck,
  IconChevronRight,
  IconClose,
  IconInfo,
  IconPlus,
  IconRefresh,
  IconRequests,
  IconSearch,
} from '@/components/operator/OperatorIcons';
import type { RescueRequest } from '@floodrelay/shared';

function OperatorAssignmentsContent() {
  const searchParams = useSearchParams();
  const requestId = searchParams.get('requestId');

  const [verifiedRequest, setVerifiedRequest] = useState<RescueRequest | null>(null);
  const [isVerifyingRequest, setIsVerifyingRequest] = useState<boolean>(Boolean(requestId));
  const [requestVerificationError, setRequestVerificationError] = useState<string | null>(null);

  const [plans, setPlans] = useState<AssignmentRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [filterTab, setFilterTab] = useState<'ALL' | 'PROPOSED' | 'COMMITTED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showGenerateModal, setShowGenerateModal] = useState(false);

  // Retrieve selected request from existing API to verify urgency, passenger count and eligibility
  useEffect(() => {
    if (!requestId) {
      setVerifiedRequest(null);
      setRequestVerificationError(null);
      setIsVerifyingRequest(false);
      return;
    }

    const currentRequestId = requestId;
    let isMounted = true;
    async function verifyRequest() {
      setIsVerifyingRequest(true);
      setRequestVerificationError(null);
      try {
        const req = await apiClient.getRequest(currentRequestId);
        if (isMounted) {
          setVerifiedRequest(req);
        }
      } catch (err) {
        if (isMounted) {
          setVerifiedRequest(null);
          if (err instanceof ApiClientError && err.statusCode === 404) {
            setRequestVerificationError(
              `Request #${requestId} was not found in the operational database. It may be invalid or deleted.`,
            );
          } else {
            setRequestVerificationError(
              (err as Error).message || `Unable to verify request #${requestId} with database.`,
            );
          }
        }
      } finally {
        if (isMounted) {
          setIsVerifyingRequest(false);
        }
      }
    }

    verifyRequest();
    return () => {
      isMounted = false;
    };
  }, [requestId]);

  // Determine if verified request is eligible for scenario-wide VRP solver planning
  const eligibility = useMemo(() => {
    if (!verifiedRequest) {
      return {
        isEligible: false,
        reason: 'UNVERIFIED',
        badgeText: 'UNVERIFIED',
        description: isVerifyingRequest
          ? 'Verifying request status with operational database...'
          : 'Waiting for database verification...',
      };
    }

    if (verifiedRequest.isFlaggedDuplicate) {
      return {
        isEligible: false,
        reason: 'DUPLICATE',
        badgeText: 'INELIGIBLE: DUPLICATE',
        description: `Flagged as duplicate distress incident${verifiedRequest.duplicateOfId ? ` of #${verifiedRequest.duplicateOfId}` : ''}. Solver excludes duplicate calls.`,
      };
    }

    if (verifiedRequest.status === 'ASSIGNED') {
      return {
        isEligible: false,
        reason: 'ASSIGNED',
        badgeText: 'INELIGIBLE: ALREADY ASSIGNED',
        description:
          'Incident has already been assigned to an active rescue craft in a committed mission plan.',
      };
    }

    if (verifiedRequest.status === 'IN_TRANSIT') {
      return {
        isEligible: false,
        reason: 'IN_TRANSIT',
        badgeText: 'INELIGIBLE: IN TRANSIT',
        description: 'Rescue craft is currently en route to this incident location.',
      };
    }

    if (verifiedRequest.status === 'RESCUED') {
      return {
        isEligible: false,
        reason: 'RESCUED',
        badgeText: 'INELIGIBLE: RESCUED',
        description: 'Rescue mission has already been successfully completed for this incident.',
      };
    }

    if (verifiedRequest.status === 'CANCELLED') {
      return {
        isEligible: false,
        reason: 'CANCELLED',
        badgeText: 'INELIGIBLE: CANCELLED',
        description: 'This distress call was cancelled and is closed for dispatch.',
      };
    }

    if (verifiedRequest.status === 'PENDING') {
      return {
        isEligible: true,
        reason: 'PENDING_ELIGIBLE',
        badgeText: 'VERIFIED • ELIGIBLE FOR PLANNING',
        description:
          'Pending distress call verified in database. Ready for scenario-wide VRP optimization.',
      };
    }

    return {
      isEligible: false,
      reason: 'UNKNOWN',
      badgeText: `INELIGIBLE: ${verifiedRequest.status}`,
      description: `Current status is ${verifiedRequest.status}.`,
    };
  }, [verifiedRequest, isVerifyingRequest]);

  // When requestId is present, proposal generation strictly requires successful verification and isEligible === true.
  // When no requestId is present, normal scenario-wide planning is preserved without request verification.
  const isPlanningAllowed = useMemo(() => {
    if (!requestId) return true;
    if (isVerifyingRequest || requestVerificationError || !verifiedRequest) return false;
    return eligibility.isEligible;
  }, [
    requestId,
    isVerifyingRequest,
    requestVerificationError,
    verifiedRequest,
    eligibility.isEligible,
  ]);

  const planningDisabledReason = useMemo(() => {
    if (!requestId || isPlanningAllowed) return null;
    if (isVerifyingRequest) {
      return `Verifying focused request #${requestId} against operational database...`;
    }
    if (requestVerificationError) {
      return requestVerificationError;
    }
    if (!verifiedRequest) {
      return `Focused request #${requestId} could not be verified in the operational database.`;
    }
    if (!eligibility.isEligible) {
      return `Focused request #${requestId} is not eligible for new planning (${eligibility.reason}): ${eligibility.description}`;
    }
    return 'Proposal generation is disabled for this focused request context.';
  }, [
    requestId,
    isPlanningAllowed,
    isVerifyingRequest,
    requestVerificationError,
    verifiedRequest,
    eligibility,
  ]);

  // Proposal modal form state
  const [algorithm, setAlgorithm] = useState<'cluster-allocation' | 'nearest-first' | 'savings'>(
    'cluster-allocation',
  );
  const [scenarioId, setScenarioId] = useState('scenario-delhi-yamuna-demo');
  const [maxShiftMinutes, setMaxShiftMinutes] = useState(480);
  const [preserveFrozen, setPreserveFrozen] = useState(true);
  const [includeUnverified, setIncludeUnverified] = useState(false);
  const [isSubmittingProposal, setIsSubmittingProposal] = useState(false);
  const [proposalError, setProposalError] = useState<string | null>(null);
  const [newlyCreatedPlanId, setNewlyCreatedPlanId] = useState<string | null>(null);
  const [lastGeneratedPlan, setLastGeneratedPlan] = useState<AssignmentRecord | null>(null);

  const fetchAssignments = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await apiClient.listAssignments();
      setPlans(data || []);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError((err as Error).message || 'Failed to load assignment plans from database.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  const handleGenerateProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingProposal) return;

    // Guard 1: Must be allowed by current client context
    if (!isPlanningAllowed) {
      setProposalError(
        planningDisabledReason ||
          'Cannot generate solver proposal: focused request context is ineligible or unverified.',
      );
      return;
    }

    try {
      setIsSubmittingProposal(true);
      setProposalError(null);

      // Guard 2: Recheck focused request latest database status immediately before submission
      if (requestId) {
        let freshRequest: RescueRequest;
        try {
          freshRequest = await apiClient.getRequest(requestId);
        } catch (freshErr) {
          const is404 =
            (freshErr instanceof ApiClientError &&
              (freshErr.statusCode === 404 || freshErr.isNotFound)) ||
            (freshErr as { statusCode?: number }).statusCode === 404;
          const errMsg = is404
            ? `Focused request #${requestId} was not found in database (it may have been deleted or cancelled).`
            : (freshErr as Error).message ||
              `Failed to re-verify request #${requestId} before solver run.`;
          setVerifiedRequest(null);
          setRequestVerificationError(errMsg);
          setProposalError(`Pre-dispatch verification check failed: ${errMsg}`);
          return;
        }

        // Keep local state synchronized with database
        setVerifiedRequest(freshRequest);

        if (freshRequest.isFlaggedDuplicate) {
          setProposalError(
            `Incident #${requestId} was flagged as duplicate${
              freshRequest.duplicateOfId ? ` of #${freshRequest.duplicateOfId}` : ''
            }. Proposal generation blocked.`,
          );
          return;
        }

        if (freshRequest.status !== 'PENDING') {
          setProposalError(
            `Incident #${requestId} is no longer pending (current database status: ${freshRequest.status}). Proposal generation blocked to prevent stale assignment.`,
          );
          return;
        }
      }

      const input: ProposeAssignmentInput = {
        algorithm,
        scenarioId: scenarioId.trim() || 'scenario-delhi-yamuna-demo',
        maxShiftMinutes: Number(maxShiftMinutes) || 480,
        preserveFrozen,
        includeUnverified,
      };

      const result = await apiClient.proposeAssignment(input);
      setNewlyCreatedPlanId(result.id);
      setLastGeneratedPlan(result);
      await fetchAssignments();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setProposalError(err.message);
      } else {
        setProposalError((err as Error).message || 'Failed to generate solver proposal.');
      }
    } finally {
      setIsSubmittingProposal(false);
    }
  };

  // Inspect whether the selected/focused request was served in the newly generated proposal
  const requestInclusionResult = useMemo(() => {
    if (!requestId || !lastGeneratedPlan) return null;

    for (const route of lastGeneratedPlan.routes || []) {
      if (route.servedRequestIds?.includes(requestId)) {
        return {
          status: 'SERVED' as const,
          resourceId: route.resourceId,
          message: `Request #${requestId} was included in proposed routes for Craft "${route.resourceId}".`,
        };
      }
      const stop = route.stops?.find((s) => s.targetId === requestId && s.type === 'PICKUP');
      if (stop) {
        return {
          status: 'SERVED' as const,
          resourceId: route.resourceId,
          message: `Request #${requestId} was included in proposed routes for Craft "${route.resourceId}" (Stop #${stop.stopNumber}).`,
        };
      }
    }

    const isUnserved = lastGeneratedPlan.unserved?.some(
      (u) =>
        (typeof u === 'string' && u === requestId) ||
        (typeof u === 'object' && u !== null && 'requestId' in u && u.requestId === requestId),
    );

    if (isUnserved) {
      return {
        status: 'UNSERVED' as const,
        message: `Request #${requestId} could not be served under the current scenario constraints (craft capacity or shift limits).`,
      };
    }

    return {
      status: 'NOT_IN_SCENARIO' as const,
      message: `Request #${requestId} was not included in active scenario "${lastGeneratedPlan.scenarioId || scenarioId}".`,
    };
  }, [requestId, lastGeneratedPlan, scenarioId]);

  const filteredPlans = plans.filter((plan) => {
    if (filterTab !== 'ALL' && plan.status !== filterTab) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = plan.id.toLowerCase().includes(q);
      const matchScenario = (plan.scenario_id ?? plan.scenarioId ?? '').toLowerCase().includes(q);
      const matchTitle = (plan.title ?? '').toLowerCase().includes(q);
      if (!matchId && !matchScenario && !matchTitle) return false;
    }
    return true;
  });

  const proposedCount = plans.filter((p) => p.status === 'PROPOSED').length;
  const committedCount = plans.filter((p) => p.status === 'COMMITTED').length;
  const totalUnservedCount = plans.reduce((acc, p) => acc + (p.unserved?.length ?? 0), 0);
  const totalServedRequests = plans.reduce(
    (acc, p) => acc + (p.metrics?.servedRequestsCount ?? 0),
    0,
  );

  return (
    <div className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Banner Notice */}
      <div className="bg-[#141414] text-[#FAFAFA] rounded-xl p-3.5 sm:p-4 border border-[#262626] flex items-start gap-3">
        <IconAudit className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
        <div className="text-xs">
          <span className="font-semibold text-[#2DD4BF]">
            Live PostGIS &amp; Solver Integration
          </span>
          <p className="text-[#A3A3A3] mt-0.5 leading-relaxed">
            Connected to PostgreSQL/PostGIS database. VRP solver generates mathematical allocation
            proposals. Committing records an operator-approved plan in the database; it does not
            initiate physical boat dispatch.
          </p>
        </div>
      </div>

      {/* Focused Request Context Banner (When navigated from Requests) */}
      {requestId && (
        <>
          {isVerifyingRequest ? (
            <div className="bg-[#141414] border border-[#262626] rounded-xl p-4 sm:p-5 flex items-center gap-3 text-xs text-[#A3A3A3]">
              <span className="w-4 h-4 border-2 border-[#262626] border-t-[#2DD4BF] rounded-full animate-spin shrink-0" />
              <span className="font-geist-mono">
                Verifying request #{requestId} against operational database...
              </span>
            </div>
          ) : requestVerificationError ? (
            <div className="bg-[#FBBF24]/10 border border-[#FBBF24]/30 rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#FBBF24]/20 pb-3">
                <div className="flex items-center gap-2">
                  <IconInfo className="w-4 h-4 text-[#FBBF24]" />
                  <span className="font-geist-mono text-xs font-semibold uppercase tracking-wider text-[#FBBF24]">
                    Unverified or Missing Request Context (#{requestId})
                  </span>
                </div>
                <Link
                  href="/operator/assignments"
                  className="text-xs text-[#FBBF24] hover:text-[#FAFAFA] flex items-center gap-1 font-medium"
                  title="Clear focused request context"
                >
                  <span>Clear Context</span>
                  <IconClose className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="text-xs text-[#FAFAFA] leading-relaxed space-y-1">
                <p className="font-semibold text-[#FBBF24]">{requestVerificationError}</p>
                <p className="text-[#A3A3A3]">
                  URL query parameters cannot be verified against the operational database.
                  Scenario-wide solver proposals will only evaluate valid pending requests persisted
                  in PostgreSQL.
                </p>
              </div>
            </div>
          ) : verifiedRequest ? (
            <div
              className={`bg-[#141414] border ${
                eligibility.isEligible ? 'border-[#2DD4BF]/50' : 'border-[#FBBF24]/50'
              } rounded-xl p-4 sm:p-5 space-y-3`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#262626] pb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      eligibility.isEligible ? 'bg-[#2DD4BF] animate-pulse' : 'bg-[#FBBF24]'
                    }`}
                  />
                  <span className="font-geist-mono text-xs font-semibold uppercase tracking-wider text-[#2DD4BF]">
                    Focused Request Planning Context
                  </span>
                  <span
                    className={`text-[10px] font-geist-mono font-semibold px-2 py-0.5 rounded border ${
                      eligibility.isEligible
                        ? 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30'
                        : 'bg-[#FBBF24]/10 text-[#FBBF24] border-[#FBBF24]/30'
                    }`}
                  >
                    {eligibility.badgeText}
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-geist-mono text-xs font-semibold bg-[#1C1C1C] border border-[#262626] px-2.5 py-1 rounded text-[#FAFAFA]">
                    #{verifiedRequest.id}
                  </span>
                  <UrgencyBadge urgency={verifiedRequest.urgency} />
                  <span className="text-xs font-semibold font-geist-mono text-[#A3A3A3] bg-[#1C1C1C] border border-[#262626] px-2.5 py-1 rounded tabular-nums">
                    {verifiedRequest.peopleCount}{' '}
                    {verifiedRequest.peopleCount === 1 ? 'Person' : 'People'}
                  </span>
                  <StatusBadge status={verifiedRequest.status || 'PENDING'} />
                  <Link
                    href="/operator/assignments"
                    className="text-xs text-[#8A8A8A] hover:text-[#FAFAFA] p-1 rounded hover:bg-[#1C1C1C] transition-colors ml-1"
                    title="Clear focused request context"
                  >
                    <IconClose className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              {!eligibility.isEligible && (
                <div className="p-3 rounded-lg bg-[#FBBF24]/10 border border-[#FBBF24]/30 text-xs text-[#FAFAFA] flex items-start gap-2">
                  <IconInfo className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <span className="font-semibold text-[#FBBF24] block">
                      Incident Ineligible for New Proposal Allocation
                    </span>
                    <span className="text-[#A3A3A3]">
                      {eligibility.description} Scenario-wide solver proposals only allocate PENDING
                      distress incidents.
                    </span>
                  </div>
                  <Link
                    href="/operator/assignments"
                    className="text-xs bg-[#1C1C1C] border border-[#333333] text-[#FAFAFA] font-medium px-2.5 py-1 rounded hover:bg-[#232323] shrink-0 self-center transition-colors"
                    title="Clear focused request context to return to unrestricted scenario-wide planning"
                  >
                    Clear Context
                  </Link>
                </div>
              )}

              <div className="text-xs text-[#A3A3A3] space-y-1.5 leading-relaxed">
                <p>
                  <strong className="text-[#FAFAFA]">Scenario-Wide VRP Optimization:</strong> The
                  FloodRelay deterministic solver evaluates all eligible pending requests across the
                  operational scenario. Generating a proposal optimizes fleet tours across the
                  entire basin; it does not assign only this single request in isolation.
                </p>
                {verifiedRequest.notes && (
                  <p className="text-[11px] text-[#8A8A8A] italic">
                    Distress Notes: &ldquo;{verifiedRequest.notes}&rdquo;
                  </p>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-[#8A8A8A] font-geist-mono">
                  Active Scenario: <strong className="text-[#FAFAFA]">{scenarioId}</strong> · Shift
                  Limit: <strong className="text-[#FAFAFA]">{maxShiftMinutes}m</strong>
                </span>
                <button
                  type="button"
                  disabled={!isPlanningAllowed}
                  onClick={() => {
                    if (!isPlanningAllowed) return;
                    setNewlyCreatedPlanId(null);
                    setProposalError(null);
                    setShowGenerateModal(true);
                  }}
                  className={`h-8 px-3.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                    isPlanningAllowed
                      ? 'bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A]'
                      : 'bg-[#1C1C1C] text-[#8A8A8A] border border-[#262626] cursor-not-allowed'
                  }`}
                  title={
                    isPlanningAllowed
                      ? 'Configure and run solver'
                      : planningDisabledReason || 'Incident is not eligible for new planning'
                  }
                >
                  <IconAssignments className="w-3.5 h-3.5" />
                  <span>Configure &amp; Generate Solver Proposal</span>
                </button>
              </div>
            </div>
          ) : null}
        </>
      )}

      {/* Header and Actions */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-[#262626]">
        <div>
          <h2 className="text-lg font-semibold text-[#FAFAFA] tracking-tight">
            Rescue Resource Assignments &amp; Solver Proposals
          </h2>
          <p className="text-xs text-[#8A8A8A] mt-1">
            Human-supervised fleet allocation. Distinct separation between automated solver
            proposals and human-committed field plans.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={fetchAssignments}
            disabled={isLoading}
            className="h-9 px-3 rounded-md border border-[#262626] text-[#FAFAFA] hover:bg-[#1C1C1C] text-xs font-medium flex items-center gap-1.5 bg-[#141414] transition-colors"
            title="Refresh assignment plans from database"
          >
            <IconRefresh
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#2DD4BF]' : ''}`}
            />
            <span>Refresh</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!isPlanningAllowed}
              onClick={() => {
                if (!isPlanningAllowed) return;
                setNewlyCreatedPlanId(null);
                setProposalError(null);
                setShowGenerateModal(true);
              }}
              className={`h-9 px-3.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                isPlanningAllowed
                  ? 'bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A]'
                  : 'bg-[#1C1C1C] text-[#8A8A8A] border border-[#262626] cursor-not-allowed'
              }`}
              title={
                isPlanningAllowed
                  ? 'Generate new solver proposal'
                  : planningDisabledReason ||
                    'Planning disabled while focused request is ineligible'
              }
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>[+] Generate New VRP Solver Proposal</span>
            </button>
            {!isPlanningAllowed && (
              <Link
                href="/operator/assignments"
                className="h-9 px-3 rounded-md border border-[#FBBF24]/40 bg-[#FBBF24]/10 hover:bg-[#FBBF24]/20 text-[#FBBF24] text-xs font-medium flex items-center gap-1 transition-colors"
                title="Clear focused request context to return to unrestricted scenario-wide planning"
              >
                <span>Clear Context</span>
                <IconClose className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Metric Summary Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#141414] border border-[#262626] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#8A8A8A] mb-1">
            <span className="text-[11px] uppercase font-geist-mono tracking-wider">
              Active Committed Plans
            </span>
            <IconCheck className="w-4 h-4 text-[#4ADE80]" />
          </div>
          <div className="mt-1">
            <div className="text-2xl font-semibold font-geist-mono text-[#FAFAFA] tabular-nums">
              {committedCount}{' '}
              <span className="text-xs text-[#8A8A8A] font-geist font-normal">Committed Plans</span>
            </div>
            <p className="text-xs text-[#A3A3A3] mt-1">
              Operator-approved allocation decisions stored in PostGIS
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#262626] flex items-center justify-between text-[11px] font-geist-mono">
            <span className="text-[#4ADE80] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80]" /> Database Synced
            </span>
            <span className="text-[#8A8A8A]">PostGIS Stored</span>
          </div>
        </div>

        <div className="bg-[#141414] border border-[#262626] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#8A8A8A] mb-1">
            <span className="text-[11px] uppercase font-geist-mono tracking-wider">
              Pending Solver Proposals
            </span>
            <IconAssignments className="w-4 h-4 text-[#FBBF24]" />
          </div>
          <div className="mt-1">
            <div className="text-2xl font-semibold font-geist-mono text-[#FBBF24] tabular-nums">
              {proposedCount}{' '}
              <span className="text-xs text-[#8A8A8A] font-geist font-normal">Pending Review</span>
            </div>
            <p className="text-xs text-[#A3A3A3] mt-1">
              Awaiting operator review and formal commitment
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#262626] flex items-center justify-between text-[11px] font-geist-mono">
            <span className="text-[#FBBF24] px-1.5 py-0.5 rounded bg-[#FBBF24]/10 border border-[#FBBF24]/30">
              {proposedCount > 0 ? 'Action Required' : 'All Reviewed'}
            </span>
            <span className="text-[#8A8A8A]">VRP Solved</span>
          </div>
        </div>

        <div className="bg-[#141414] border border-[#262626] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#8A8A8A] mb-1">
            <span className="text-[11px] uppercase font-geist-mono tracking-wider">
              Unserved Demand Across Plans
            </span>
            <IconRequests className="w-4 h-4 text-[#F87171]" />
          </div>
          <div className="mt-1">
            <div className="text-2xl font-semibold font-geist-mono text-[#F87171] tabular-nums">
              {totalUnservedCount}{' '}
              <span className="text-xs text-[#8A8A8A] font-geist font-normal">
                Unserved Requests
              </span>
            </div>
            <p className="text-xs text-[#A3A3A3] mt-1">
              Excluded due to craft capacity, shift limit, or safety constraints
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#262626] flex items-center justify-between text-[11px] font-geist-mono">
            <span className="text-[#F87171]">
              {totalUnservedCount > 0 ? 'Requires Resource Scaling' : 'Demand Covered'}
            </span>
            <span className="text-[#8A8A8A]">Capacity Constrained</span>
          </div>
        </div>

        <div className="bg-[#141414] border border-[#262626] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#8A8A8A] mb-1">
            <span className="text-[11px] uppercase font-geist-mono tracking-wider">
              Requests Allocated
            </span>
            <IconInfo className="w-4 h-4 text-[#2DD4BF]" />
          </div>
          <div className="mt-1">
            <div className="text-2xl font-semibold font-geist-mono text-[#FAFAFA] tabular-nums">
              {totalServedRequests}{' '}
              <span className="text-xs text-[#8A8A8A] font-geist font-normal">Served Targets</span>
            </div>
            <p className="text-xs text-[#A3A3A3] mt-1">
              Planned pickups matched to available relief fleet
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#262626] flex items-center justify-between text-[11px] font-geist-mono">
            <span className="text-[#2DD4BF]">Active Invariant</span>
            <span className="text-[#8A8A8A]">Strict Capacity Safe</span>
          </div>
        </div>
      </section>

      {/* Main Table Workspace */}
      <div className="bg-[#141414] border border-[#262626] rounded-xl overflow-hidden">
        {/* Table Filters Strip */}
        <div className="p-4 border-b border-[#262626] flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#1C1C1C]/40">
          <div className="flex items-center gap-1 border border-[#262626] p-1 rounded-lg bg-[#141414]">
            <button
              type="button"
              onClick={() => setFilterTab('ALL')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                filterTab === 'ALL'
                  ? 'bg-[#FAFAFA] text-[#0A0A0A]'
                  : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
              }`}
            >
              All Plans ({plans.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('PROPOSED')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${
                filterTab === 'PROPOSED'
                  ? 'bg-[#FBBF24] text-[#0A0A0A]'
                  : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
              }`}
            >
              <span>Proposed</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#1C1C1C] text-[#FBBF24] font-geist-mono font-semibold tabular-nums">
                {proposedCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('COMMITTED')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${
                filterTab === 'COMMITTED'
                  ? 'bg-[#2DD4BF] text-[#0A0A0A]'
                  : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
              }`}
            >
              <span>Committed</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#1C1C1C] text-[#2DD4BF] font-geist-mono font-semibold tabular-nums">
                {committedCount}
              </span>
            </button>
          </div>

          <div className="w-full sm:w-72">
            <div className="relative">
              <IconSearch className="w-4 h-4 absolute left-2.5 top-2.5 text-[#8A8A8A]" />
              <input
                type="text"
                placeholder="Search plan ID, scenario, notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#262626] bg-[#1C1C1C] text-xs text-[#FAFAFA] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#FAFAFA]/40"
              />
            </div>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="p-4 bg-[#F87171]/10 border-b border-[#F87171]/30 text-[#F87171] text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <IconInfo className="w-4 h-4" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={fetchAssignments}
              className="font-semibold underline hover:no-underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#262626] bg-[#1C1C1C] text-[11px] font-geist-mono text-[#8A8A8A] uppercase tracking-wider">
                <th className="py-3 px-4 font-medium">Plan Identifier</th>
                <th className="py-3 px-4 font-medium">Scenario</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Assigned Fleet</th>
                <th className="py-3 px-4 font-medium">Served Requests</th>
                <th className="py-3 px-4 font-medium">Unserved</th>
                <th className="py-3 px-4 font-medium">Travel Time / Distance</th>
                <th className="py-3 px-4 font-medium">Created / Updated</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262626] text-[#A3A3A3]">
              {isLoading && plans.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#8A8A8A]">
                    <div className="flex flex-col items-center gap-2">
                      <span className="w-6 h-6 border-2 border-[#262626] border-t-[#2DD4BF] rounded-full animate-spin" />
                      <span>Loading assignment plans from database...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredPlans.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#8A8A8A]">
                    <p className="font-semibold text-[#FAFAFA]">No assignment plans found</p>
                    <p className="text-xs text-[#8A8A8A] mt-0.5">
                      {searchQuery || filterTab !== 'ALL'
                        ? 'Try clearing the search or filter tab.'
                        : 'Generate a new solver proposal to begin fleet assignment.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredPlans.map((plan) => {
                  const routesCount = plan.routes?.length ?? 0;
                  const servedCount = plan.metrics?.servedRequestsCount ?? 0;
                  const unservedCount = plan.unserved?.length ?? 0;
                  const travelTimeMin = plan.metrics?.totalTravelTimeMinutes
                    ? `${plan.metrics.totalTravelTimeMinutes.toFixed(1)}m`
                    : '—';
                  const travelDistKm = plan.metrics?.totalTravelDistanceKm
                    ? `${plan.metrics.totalTravelDistanceKm.toFixed(1)}km`
                    : '—';
                  const scenario = plan.scenario_id ?? plan.scenarioId ?? '—';

                  return (
                    <tr key={plan.id} className="hover:bg-[#1C1C1C]/70 transition-colors">
                      <td className="py-3 px-4">
                        <Link
                          href={`/operator/assignments/${plan.id}`}
                          className="font-geist-mono font-semibold text-[#2DD4BF] hover:underline flex items-center gap-1.5"
                        >
                          <IconAssignments className="w-3.5 h-3.5 shrink-0" />
                          <span>{plan.id}</span>
                        </Link>
                      </td>
                      <td className="py-3 px-4 font-geist-mono text-[11px] text-[#A3A3A3]">
                        {scenario}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={plan.status} />
                      </td>
                      <td className="py-3 px-4 font-medium text-[#FAFAFA] tabular-nums">
                        {routesCount} {routesCount === 1 ? 'Craft' : 'Crafts'}
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <span className="font-semibold text-[#4ADE80]">{servedCount}</span>
                        <span className="text-[#8A8A8A] text-[11px] ml-1">Served</span>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        {unservedCount > 0 ? (
                          <span className="font-semibold text-[#F87171] inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F87171]" />
                            {unservedCount} Unserved
                          </span>
                        ) : (
                          <span className="text-[#8A8A8A] font-geist-mono text-[11px]">0</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-geist-mono text-[11px] tabular-nums">
                        <span className="text-[#FAFAFA] font-medium">{travelTimeMin}</span>
                        <span className="text-[#525252] mx-1">/</span>
                        <span className="text-[#A3A3A3]">{travelDistKm}</span>
                      </td>
                      <td className="py-3 px-4 font-geist-mono text-[11px] text-[#8A8A8A] tabular-nums">
                        {plan.createdAt ? formatRegionDateTime(plan.createdAt) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/operator/assignments/${plan.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1C1C1C] border border-[#333333] hover:bg-[#FAFAFA] hover:text-[#0A0A0A] text-[#FAFAFA] text-xs font-medium transition-colors"
                        >
                          <span>Review</span>
                          <IconChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Solver Proposal Generation Modal */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="bg-[#141414] border border-[#262626] rounded-xl shadow-2xl max-w-lg w-full p-6 space-y-4 text-[#FAFAFA]">
            <div className="flex items-center justify-between pb-3 border-b border-[#262626]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#1C1C1C] border border-[#262626] flex items-center justify-center">
                  <IconAssignments className="w-4 h-4 text-[#2DD4BF]" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#FAFAFA]">
                    Generate VRP Solver Proposal
                  </h3>
                  <p className="text-[11px] text-[#8A8A8A] font-geist-mono">
                    Deterministic Fleet Optimization Engine
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowGenerateModal(false)}
                className="text-[#8A8A8A] hover:text-[#FAFAFA] p-1 rounded-md hover:bg-[#1C1C1C]"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            {newlyCreatedPlanId ? (
              <div className="space-y-4 py-2">
                <div className="p-4 bg-[#4ADE80]/10 border border-[#4ADE80]/30 rounded-lg space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#4ADE80]">
                    <IconCheck className="w-4 h-4" />
                    <span>Solver Proposal Successfully Generated!</span>
                  </div>
                  <p className="text-xs text-[#A3A3A3] leading-relaxed">
                    New assignment plan{' '}
                    <strong className="font-geist-mono bg-[#1C1C1C] text-[#FAFAFA] px-1.5 py-0.5 rounded border border-[#262626]">
                      {newlyCreatedPlanId}
                    </strong>{' '}
                    has been calculated and stored with status{' '}
                    <strong className="text-[#FBBF24]">PROPOSED</strong>.
                  </p>
                </div>

                {requestId && requestInclusionResult && (
                  <div className="space-y-2">
                    {requestInclusionResult.status === 'SERVED' ? (
                      <div className="bg-[#4ADE80]/10 border border-[#4ADE80]/30 text-[#FAFAFA] p-3.5 rounded-lg text-xs space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold text-[#4ADE80]">
                          <IconCheck className="w-4 h-4" />
                          <span>Focused Request #{requestId} Included in Proposed Routes</span>
                        </div>
                        <p className="text-[#A3A3A3] leading-relaxed">
                          {requestInclusionResult.message}
                        </p>
                      </div>
                    ) : requestInclusionResult.status === 'UNSERVED' ? (
                      <div className="bg-[#FBBF24]/10 border border-[#FBBF24]/30 text-[#FAFAFA] p-3.5 rounded-lg text-xs space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold text-[#FBBF24]">
                          <IconInfo className="w-4 h-4" />
                          <span>Focused Request #{requestId} Remained Unserved</span>
                        </div>
                        <p className="text-[#A3A3A3] leading-relaxed">
                          {requestInclusionResult.message}
                        </p>
                      </div>
                    ) : (
                      <div className="bg-[#1C1C1C] border border-[#262626] text-[#FAFAFA] p-3.5 rounded-lg text-xs space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <IconInfo className="w-4 h-4 text-[#2DD4BF]" />
                          <span>Focused Request #{requestId} Evaluation</span>
                        </div>
                        <p className="text-[#A3A3A3] leading-relaxed">
                          {requestInclusionResult.message}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowGenerateModal(false);
                      setNewlyCreatedPlanId(null);
                    }}
                    className="px-4 py-2 bg-[#1C1C1C] border border-[#262626] hover:bg-[#232323] text-[#A3A3A3] hover:text-[#FAFAFA] text-xs font-medium rounded-lg transition-colors"
                  >
                    Done
                  </button>
                  <Link
                    href={`/operator/assignments/${newlyCreatedPlanId}`}
                    className="px-4 py-2 bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A] text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <span>Open Review &amp; Commit Screen</span>
                    <IconChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleGenerateProposal} className="space-y-4">
                {!isPlanningAllowed && (
                  <div className="p-3.5 bg-[#FBBF24]/10 border border-[#FBBF24]/30 rounded-lg text-xs text-[#FAFAFA] space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold text-[#FBBF24]">
                      <IconInfo className="w-4 h-4" />
                      <span>Proposal Generation Blocked: Ineligible Focused Incident</span>
                    </div>
                    <p className="leading-relaxed text-[#A3A3A3]">{planningDisabledReason}</p>
                    <div className="pt-1 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#8A8A8A]">
                        Run optimization across all other pending requests:
                      </span>
                      <Link
                        href="/operator/assignments"
                        onClick={() => setShowGenerateModal(false)}
                        className="px-2.5 py-1 bg-[#FBBF24] text-[#0A0A0A] font-semibold rounded text-xs inline-flex items-center gap-1"
                      >
                        <span>Clear Context</span>
                        <IconClose className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                )}

                <div className="p-3 bg-[#1C1C1C] border border-[#262626] rounded-lg text-xs text-[#A3A3A3] space-y-1">
                  <div className="font-semibold text-[#FAFAFA] flex items-center gap-1.5">
                    <IconInfo className="w-3.5 h-3.5 text-[#2DD4BF]" />
                    <span>Decision-Support Optimization Engine</span>
                  </div>
                  <p className="leading-relaxed">
                    Generates an optimal route proposal across pending requests and available craft.
                    The resulting plan remains in{' '}
                    <strong className="text-[#FBBF24]">PROPOSED</strong> status until an operator
                    reviews and explicitly commits it.
                  </p>
                  <p className="text-[11px] text-[#8A8A8A] font-geist-mono pt-1">
                    * Live proposals execute the production deterministic VRP engine.
                  </p>
                </div>

                {proposalError && (
                  <div className="p-3 bg-[#F87171]/10 border border-[#F87171]/30 rounded-lg text-xs text-[#F87171] flex items-start gap-2">
                    <IconInfo className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">Proposal Failed: </span>
                      {proposalError}
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label
                    htmlFor="solver-algo"
                    className="block text-xs font-medium text-[#A3A3A3] font-geist-mono"
                  >
                    VRP Solver Algorithm
                  </label>
                  <select
                    id="solver-algo"
                    value={algorithm}
                    onChange={(e) =>
                      setAlgorithm(
                        e.target.value as 'cluster-allocation' | 'nearest-first' | 'savings',
                      )
                    }
                    className="w-full h-9 rounded-lg border border-[#262626] bg-[#1C1C1C] px-3 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40"
                  >
                    <option value="cluster-allocation">
                      Cluster Allocation (DBSCAN + VRP) — Recommended
                    </option>
                    <option value="savings">
                      Clarke-Wright Savings Baseline (Fast tour merges)
                    </option>
                    <option value="nearest-first">
                      Nearest First (Greedy, minimizes initial wait)
                    </option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="scenario-id"
                    className="block text-xs font-medium text-[#A3A3A3] font-geist-mono"
                  >
                    Scenario Identifier
                  </label>
                  <input
                    id="scenario-id"
                    type="text"
                    value={scenarioId}
                    onChange={(e) => setScenarioId(e.target.value)}
                    placeholder="scenario-delhi-yamuna-demo"
                    className="w-full h-9 rounded-lg border border-[#262626] bg-[#1C1C1C] px-3 text-xs font-geist-mono text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="max-shift"
                    className="block text-xs font-medium text-[#A3A3A3] font-geist-mono"
                  >
                    Maximum Shift Duration (Minutes)
                  </label>
                  <input
                    id="max-shift"
                    type="number"
                    min="30"
                    max="1440"
                    value={maxShiftMinutes}
                    onChange={(e) => setMaxShiftMinutes(Number(e.target.value))}
                    className="w-full h-9 rounded-lg border border-[#262626] bg-[#1C1C1C] px-3 text-xs font-geist-mono text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40"
                  />
                </div>

                <div className="space-y-2 pt-1 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preserveFrozen}
                      onChange={(e) => setPreserveFrozen(e.target.checked)}
                      className="rounded accent-[#2DD4BF] border-[#333333] cursor-pointer"
                    />
                    <span className="text-[#A3A3A3]">
                      Preserve existing frozen stops from previous committed plan
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeUnverified}
                      onChange={(e) => setIncludeUnverified(e.target.checked)}
                      className="rounded accent-[#2DD4BF] border-[#333333] cursor-pointer"
                    />
                    <span className="text-[#A3A3A3]">
                      Include unverified requests in proposal optimization
                    </span>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[#262626]">
                  <button
                    type="button"
                    onClick={() => setShowGenerateModal(false)}
                    disabled={isSubmittingProposal}
                    className="px-4 py-2 bg-[#1C1C1C] border border-[#262626] hover:bg-[#232323] text-[#A3A3A3] hover:text-[#FAFAFA] text-xs font-medium rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingProposal || !isPlanningAllowed}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                      !isPlanningAllowed || isSubmittingProposal
                        ? 'bg-[#1C1C1C] text-[#8A8A8A] border border-[#262626] cursor-not-allowed'
                        : 'bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A]'
                    }`}
                    title={
                      !isPlanningAllowed
                        ? planningDisabledReason ||
                          'Planning disabled while focused request is ineligible'
                        : 'Generate solver proposal'
                    }
                  >
                    {isSubmittingProposal ? (
                      <>
                        <span className="w-3.5 h-3.5 border-2 border-[#8A8A8A] border-t-transparent rounded-full animate-spin" />
                        <span>Running Solver...</span>
                      </>
                    ) : (
                      <>
                        <IconAssignments className="w-3.5 h-3.5" />
                        <span>Generate Solver Proposal</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function OperatorAssignmentsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs font-geist-mono text-[#8A8A8A]">
          Loading assignments workspace...
        </div>
      }
    >
      <OperatorAssignmentsContent />
    </Suspense>
  );
}
