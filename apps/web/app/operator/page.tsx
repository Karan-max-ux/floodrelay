'use client';

import React, { useMemo, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import type { RescueRequest, OperationalEvent, RescueResource, Shelter } from '@floodrelay/shared';
import type { AssignmentRecord } from '@/lib/api/types';
import { apiClient } from '@/lib/api/client';
import { isAbortError } from '@/lib/api/errors';
import { formatRegionTime, REGION_CONFIG } from '@/lib/region';
import { useLivePolling } from '@/hooks/useLivePolling';
import { useFloodForecast } from '@/hooks/useFloodForecast';
import { useOperatorAuth } from '@/lib/auth/OperatorAuthContext';
import { hasPermission } from '@/lib/auth/permissions';
import StatusBadge from '@/components/ui/StatusBadge';
import UrgencyBadge from '@/components/ui/UrgencyBadge';
import LiveStatusIndicator from '@/components/operator/LiveStatusIndicator';
import { ResourceStatusPanel } from '@/components/operator/ResourceStatusPanel';
import { RoadBlockageModal } from '@/components/operator/RoadBlockageModal';
import LeafletMapWrapper from '@/components/operator/map/LeafletMapWrapper';
import type {
  StagedAsset,
  StagedShelter,
  SelectedMapEntity,
  MapLayers,
} from '@/components/operator/map/LeafletMapCanvas';
import {
  IconRequests,
  IconAssignments,
  IconLiveMap,
  IconEvents,
  IconHazard,
  IconInfo,
  IconMedical,
  IconChevronRight,
  IconCheck,
  IconExternalLink,
} from '@/components/operator/OperatorIcons';

interface DashboardData {
  requests: RescueRequest[];
  assignments: AssignmentRecord[] | null;
  recentEvents: OperationalEvent[] | null;
  resources: RescueResource[] | null;
  shelters: Shelter[] | null;
  assignmentsError: string | null;
  assignmentsStale: boolean;
  eventsError: string | null;
  eventsStale: boolean;
  resourcesError: string | null;
  resourcesStale: boolean;
  sheltersError: string | null;
  sheltersStale: boolean;
  hasPartialFailure: boolean;
}

const PREVIEW_MAP_LAYERS: MapLayers = {
  incidents: true,
  craft: true,
  shelters: true,
  routes: true,
  blockages: false,
  repairOverlay: false,
  floodForecast: false,
};

const URGENCY_WEIGHT: Record<string, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export default function OperatorOverviewPage() {
  const { operator } = useOperatorAuth();
  const canManageRoadZones = hasPermission(operator, 'MANAGE_BLOCKED_ZONES');
  const [isRoadBlockageOpen, setIsRoadBlockageOpen] = useState(false);
  const [previewSelectedEntity, setPreviewSelectedEntity] = useState<SelectedMapEntity>(null);
  const [lastFullSyncAt, setLastFullSyncAt] = useState<Date | null>(null);

  const previousDataRef = useRef<{
    assignments: AssignmentRecord[] | null;
    recentEvents: OperationalEvent[] | null;
    resources: RescueResource[] | null;
    shelters: Shelter[] | null;
  }>({
    assignments: null,
    recentEvents: null,
    resources: null,
    shelters: null,
  });

  const {
    data: forecastContext,
    status: forecastStatus,
    error: forecastError,
  } = useFloodForecast({ lat: 28.65, lng: 77.23, days: 7 });

  const fetchDashboardData = useCallback(async (signal?: AbortSignal): Promise<DashboardData> => {
    const [requestsResult, assignmentsResult, eventsResult, resourcesResult, sheltersResult] =
      await Promise.allSettled([
        apiClient.listRequests(undefined, signal),
        apiClient.listAssignments(undefined, signal),
        apiClient.listOperationalEvents({ limit: 15 }, signal),
        apiClient.listResources(undefined, signal),
        apiClient.listShelters(signal),
      ]);

    if (signal?.aborted) {
      throw (
        (requestsResult.status === 'rejected' && isAbortError(requestsResult.reason)
          ? requestsResult.reason
          : null) || new DOMException('The operation was aborted', 'AbortError')
      );
    }

    if (requestsResult.status === 'rejected') {
      throw requestsResult.reason;
    }

    const requests = requestsResult.value || [];

    let assignments: AssignmentRecord[] | null = null;
    let assignmentsError: string | null = null;
    let assignmentsStale = false;
    if (assignmentsResult.status === 'fulfilled') {
      assignments = assignmentsResult.value || [];
      previousDataRef.current.assignments = assignments;
    } else {
      const err = assignmentsResult.reason as Error;
      if (!isAbortError(err)) {
        assignmentsError = err?.message || 'Failed to fetch assignments';
        if (previousDataRef.current.assignments !== null) {
          assignments = previousDataRef.current.assignments;
          assignmentsStale = true;
        }
      } else {
        assignments = previousDataRef.current.assignments;
      }
    }

    let recentEvents: OperationalEvent[] | null = null;
    let eventsError: string | null = null;
    let eventsStale = false;
    if (eventsResult.status === 'fulfilled') {
      recentEvents = eventsResult.value || [];
      previousDataRef.current.recentEvents = recentEvents;
    } else {
      const err = eventsResult.reason as Error;
      if (!isAbortError(err)) {
        eventsError = err?.message || 'Failed to fetch operational events';
        if (previousDataRef.current.recentEvents !== null) {
          recentEvents = previousDataRef.current.recentEvents;
          eventsStale = true;
        }
      } else {
        recentEvents = previousDataRef.current.recentEvents;
      }
    }

    let resources: RescueResource[] | null = null;
    let resourcesError: string | null = null;
    let resourcesStale = false;
    if (resourcesResult.status === 'fulfilled') {
      resources = resourcesResult.value || [];
      previousDataRef.current.resources = resources;
    } else {
      const err = resourcesResult.reason as Error;
      if (!isAbortError(err)) {
        resourcesError = err?.message || 'Failed to fetch rescue fleet roster';
        if (previousDataRef.current.resources !== null) {
          resources = previousDataRef.current.resources;
          resourcesStale = true;
        }
      } else {
        resources = previousDataRef.current.resources;
      }
    }

    let shelters: Shelter[] | null = null;
    let sheltersError: string | null = null;
    let sheltersStale = false;
    if (sheltersResult.status === 'fulfilled') {
      shelters = sheltersResult.value || [];
      previousDataRef.current.shelters = shelters;
    } else {
      const err = sheltersResult.reason as Error;
      if (!isAbortError(err)) {
        sheltersError = err?.message || 'Failed to fetch shelter inventory';
        if (previousDataRef.current.shelters !== null) {
          shelters = previousDataRef.current.shelters;
          sheltersStale = true;
        }
      } else {
        shelters = previousDataRef.current.shelters;
      }
    }

    return {
      requests,
      assignments,
      recentEvents,
      resources,
      shelters,
      assignmentsError,
      assignmentsStale,
      eventsError,
      eventsStale,
      resourcesError,
      resourcesStale,
      sheltersError,
      sheltersStale,
      hasPartialFailure: Boolean(
        assignmentsError || eventsError || resourcesError || sheltersError,
      ),
    };
  }, []);

  const {
    data: dashboardData,
    status,
    isLoading,
    isRefreshing,
    error,
    refresh,
  } = useLivePolling<DashboardData>(fetchDashboardData, {
    intervalMs: 10000,
    enabled: true,
    onSuccess: (result) => {
      if (!result.hasPartialFailure) {
        setLastFullSyncAt(new Date());
      }
    },
    onError: (err) => {
      console.warn('[OperatorOverview] Live polling failure:', err.message);
    },
  });

  const effectiveStatus =
    dashboardData?.hasPartialFailure && status === 'UP_TO_DATE' ? 'STALE' : status;

  const requests = dashboardData?.requests ?? [];
  const assignments = dashboardData?.assignments ?? [];
  const recentEvents = dashboardData?.recentEvents ?? [];
  const resources = dashboardData?.resources ?? [];
  const shelters = dashboardData?.shelters ?? [];
  const resourcesError = dashboardData?.resourcesError ?? null;
  const resourcesStale = dashboardData?.resourcesStale ?? false;

  const metrics = useMemo(() => {
    const activeNonDuplicateRequests = requests.filter(
      (r) =>
        !r.isFlaggedDuplicate &&
        (!r.status ||
          r.status === 'PENDING' ||
          r.status === 'ASSIGNED' ||
          r.status === 'IN_TRANSIT'),
    );
    const pendingRequests = activeNonDuplicateRequests.filter(
      (r) => !r.status || r.status === 'PENDING',
    );
    const criticalActive = activeNonDuplicateRequests.filter(
      (r) => r.urgency === 'CRITICAL',
    ).length;
    const highActive = activeNonDuplicateRequests.filter((r) => r.urgency === 'HIGH').length;
    const awaitingPassengers = activeNonDuplicateRequests.reduce(
      (acc, r) => acc + (r.peopleCount || 0),
      0,
    );
    const duplicateCount = requests.filter((r) => Boolean(r.isFlaggedDuplicate)).length;

    const availableResources = resources.filter((r) => r.status === 'AVAILABLE').length;
    const realResourcesCount = resources.filter((r) => r.source === 'REAL').length;
    const simulatedResourcesCount = resources.filter((r) => r.source === 'SIMULATED').length;

    const committedAssignmentsCount = assignments.filter((a) => a.status === 'COMMITTED').length;
    const proposedAssignmentsCount = assignments.filter((a) => a.status === 'PROPOSED').length;
    const latestAssignment = assignments[0] || null;
    const unservedCount = latestAssignment?.unserved?.length ?? 0;

    const activeShelters = shelters;
    const totalShelterCapacity = activeShelters.reduce((sum, s) => sum + (s.capacity || 0), 0);
    const totalShelterOccupancy = activeShelters.reduce(
      (sum, s) => sum + (s.currentOccupancy || 0),
      0,
    );
    const availableShelterBeds = Math.max(0, totalShelterCapacity - totalShelterOccupancy);

    return {
      activeCount: activeNonDuplicateRequests.length,
      pendingCount: pendingRequests.length,
      criticalActive,
      highActive,
      awaitingPassengers,
      duplicateCount,
      totalRequests: requests.length,
      availableResources,
      realResourcesCount,
      simulatedResourcesCount,
      committedAssignmentsCount,
      proposedAssignmentsCount,
      latestAssignment,
      unservedCount,
      activeSheltersCount: activeShelters.length,
      totalShelterCapacity,
      availableShelterBeds,
    };
  }, [requests, resources, assignments, shelters]);

  const criticalTriageQueue = useMemo(() => {
    return requests
      .filter(
        (r) =>
          !r.isFlaggedDuplicate &&
          (!r.status ||
            r.status === 'PENDING' ||
            r.status === 'ASSIGNED' ||
            r.status === 'IN_TRANSIT'),
      )
      .sort((a, b) => {
        const wa = URGENCY_WEIGHT[a.urgency] ?? 9;
        const wb = URGENCY_WEIGHT[b.urgency] ?? 9;
        if (wa !== wb) return wa - wb;
        return (b.peopleCount || 0) - (a.peopleCount || 0);
      })
      .slice(0, 6);
  }, [requests]);

  const previewFleet = useMemo<StagedAsset[]>(() => {
    return resources.map((res) => ({
      id: res.id,
      name: res.name || res.id,
      type: res.type,
      capacity: res.capacity,
      speedKmH: res.speedKmH,
      lat: res.lat,
      lng: res.lng,
      status:
        res.status === 'ASSIGNED' || res.status === 'EN_ROUTE'
          ? 'ASSIGNED'
          : res.status === 'AVAILABLE'
            ? 'AVAILABLE'
            : 'STANDBY',
      depotName: res.notes || 'Staged Asset',
      source: res.source,
    }));
  }, [resources]);

  const previewShelters = useMemo<StagedShelter[]>(() => {
    return shelters.map((s) => ({
      id: s.id,
      name: s.name,
      lat: s.lat,
      lng: s.lng,
      capacity: s.capacity,
      availableBeds: Math.max(0, (s.capacity || 0) - (s.currentOccupancy || 0)),
      status: 'OPERATIONAL',
      source: s.source || 'REAL',
    }));
  }, [shelters]);

  const forecastSeries = useMemo(() => {
    const daily = forecastContext?.daily || [];
    const maxDischarge = Math.max(
      1,
      ...daily.map((d) => d.dischargeMeanM3S ?? d.dischargeMaxM3S ?? d.dischargeM3S ?? 0),
    );
    return {
      daily: daily.slice(0, 7),
      maxDischarge,
    };
  }, [forecastContext]);

  return (
    <div
      className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6"
      data-testid="operator-dashboard"
    >
      {/* Top Action & Sync Strip */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA] tracking-tight">
            {REGION_CONFIG.operatorTitle}
          </h2>
          <p className="text-xs text-[#8A8A8A] font-geist-mono mt-0.5">
            {REGION_CONFIG.floodplain} · Human-supervised decision support
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageRoadZones && (
            <button
              className="h-8 inline-flex items-center gap-1.5 px-3 rounded-md bg-[#F87171]/15 border border-[#F87171]/40 hover:bg-[#F87171]/25 text-[#F87171] text-xs font-medium transition-colors"
              onClick={() => setIsRoadBlockageOpen(true)}
              type="button"
            >
              <IconHazard className="w-3.5 h-3.5" />
              <span>Register Road Hazard</span>
            </button>
          )}

          <LiveStatusIndicator
            isRefreshing={isRefreshing}
            lastUpdated={lastFullSyncAt}
            onRefresh={refresh}
            status={effectiveStatus}
          />
        </div>
      </div>

      {/* Active Critical Priority Alert Banner */}
      {metrics.criticalActive > 0 && (
        <div className="px-4 py-3 rounded-xl bg-[#F87171]/10 border border-[#F87171]/30 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#F87171] animate-pulse shrink-0" />
            <div className="text-[#FAFAFA]">
              <span className="font-semibold text-[#F87171]">
                Active Critical Priority Distress Alerts:{' '}
              </span>
              <span className="text-[#A3A3A3]">
                {metrics.criticalActive} deduplicated critical ticket
                {metrics.criticalActive === 1 ? '' : 's'} awaiting rescue dispatch review.
              </span>
            </div>
          </div>
          <Link
            className="text-[#F87171] font-geist-mono text-[11px] font-medium hover:underline inline-flex items-center gap-1"
            href="/operator/requests?urgency=CRITICAL"
          >
            <span>Review Critical Requests</span>
            <IconChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Backend Connection Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-[#F87171]/10 border border-[#F87171]/35 text-[#F87171] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <IconInfo className="w-4 h-4 shrink-0" />
            <span>{error.message || 'Unable to connect to FloodRelay command backend'}</span>
          </div>
          <button
            className="px-3 py-1.5 rounded-md bg-[#F87171] text-[#0A0A0A] font-semibold text-xs hover:bg-[#FCA5A5] transition-colors"
            onClick={() => void refresh()}
            type="button"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* Partial Telemetry Failure Notice */}
      {dashboardData?.hasPartialFailure && (
        <div className="p-3.5 rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/30 text-[#FBBF24] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <IconInfo className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Partial Telemetry Warning: </span>
              <span className="text-[#FAFAFA]/85">
                One or more feeds failed to refresh. Previously cached records are preserved where
                available.
              </span>
              <div className="text-[11px] font-geist-mono text-[#FBBF24]/90 mt-1 flex flex-wrap gap-x-4 gap-y-0.5">
                {dashboardData.assignmentsError && (
                  <span>
                    • Assignments: {dashboardData.assignmentsError} (
                    {dashboardData.assignmentsStale ? 'Cached' : 'No cache'})
                  </span>
                )}
                {dashboardData.eventsError && (
                  <span>
                    • Events: {dashboardData.eventsError} (
                    {dashboardData.eventsStale ? 'Cached' : 'No cache'})
                  </span>
                )}
                {dashboardData.resourcesError && (
                  <span>
                    • Resources: {dashboardData.resourcesError} (
                    {dashboardData.resourcesStale ? 'Cached' : 'No cache'})
                  </span>
                )}
                {dashboardData.sheltersError && (
                  <span>
                    • Shelters: {dashboardData.sheltersError} (
                    {dashboardData.sheltersStale ? 'Cached' : 'No cache'})
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            className="px-2.5 py-1 rounded-md bg-[#1C1C1C] border border-[#333333] hover:bg-[#232323] text-[#FAFAFA] font-medium text-xs transition-colors"
            onClick={() => void refresh()}
            type="button"
          >
            Retry Feeds
          </button>
        </div>
      )}

      {/* 4 PRIMARY KPI CARDS */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Awaiting Rescue (Deduplicated Active Queue) */}
        <div className="bg-[#141414] border border-[#262626] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-geist-mono uppercase tracking-wider text-[#8A8A8A]">
              Active Rescue Queue
            </span>
            <IconRequests className="w-4 h-4 text-[#F87171]" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-semibold font-geist-mono tabular-nums text-[#FAFAFA]">
                {isLoading && !dashboardData ? '—' : metrics.activeCount}
              </span>
              <span className="text-xs text-[#A3A3A3]">Active Tickets</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-geist-mono">
              <span className="text-[#F87171]">{metrics.criticalActive} Critical</span>
              <span className="text-[#333333]">·</span>
              <span className="text-[#FB923C]">{metrics.highActive} High</span>
              <span className="text-[#333333]">·</span>
              <span className="text-[#A3A3A3] tabular-nums">{metrics.awaitingPassengers} pax</span>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#262626] flex items-center justify-between text-[11px] font-geist-mono">
            <span className="text-[#8A8A8A]">
              {metrics.duplicateCount > 0
                ? `${metrics.duplicateCount} dup excluded`
                : 'Deduplicated'}
            </span>
            <Link
              className="text-[#2DD4BF] hover:underline inline-flex items-center gap-1"
              href="/operator/requests"
            >
              <span>Queue ({metrics.pendingCount} Pending)</span>
              <IconChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* KPI 2: Fleet Readiness */}
        <div className="bg-[#141414] border border-[#262626] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-geist-mono uppercase tracking-wider text-[#8A8A8A]">
              Fleet Readiness
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-geist-mono uppercase border ${
                resourcesError
                  ? 'bg-[#F87171]/10 text-[#F87171] border-[#F87171]/30'
                  : resourcesStale
                    ? 'bg-[#FBBF24]/10 text-[#FBBF24] border-[#FBBF24]/30'
                    : 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30'
              }`}
            >
              {resourcesError ? 'FEED ERROR' : resourcesStale ? 'STALE' : 'AUTHORITATIVE'}
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-semibold font-geist-mono tabular-nums text-[#FAFAFA]">
                {isLoading && dashboardData?.resources === null ? '—' : metrics.availableResources}
              </span>
              <span className="text-xs text-[#A3A3A3]">/ {resources.length} Craft Standby</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-[11px] font-geist-mono text-[#A3A3A3]">
              <span className="text-[#4ADE80]">{metrics.realResourcesCount} REAL</span>
              <span className="text-[#333333]">·</span>
              <span
                className={
                  metrics.simulatedResourcesCount > 0 ? 'text-[#FBBF24]' : 'text-[#8A8A8A]'
                }
              >
                {metrics.simulatedResourcesCount} SIMULATED
              </span>
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#262626] flex items-center justify-between text-[11px] font-geist-mono">
            <span className="text-[#8A8A8A]">GET /operations/resources</span>
            <Link
              className="text-[#2DD4BF] hover:underline inline-flex items-center gap-1"
              href="/operator/fleet"
            >
              <span>Manage Fleet</span>
              <IconChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* KPI 3: Assignment Plans & Human Supervision */}
        <div className="bg-[#141414] border border-[#262626] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-geist-mono uppercase tracking-wider text-[#8A8A8A]">
              Assignments & Demand
            </span>
            {dashboardData?.assignmentsStale ? (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-geist-mono bg-[#FBBF24]/10 text-[#FBBF24] border border-[#FBBF24]/30">
                CACHED
              </span>
            ) : dashboardData?.assignmentsError && !dashboardData?.assignments ? (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-geist-mono bg-[#F87171]/10 text-[#F87171] border border-[#F87171]/30">
                ERROR
              </span>
            ) : (
              <IconAssignments className="w-4 h-4 text-[#2DD4BF]" />
            )}
          </div>
          <div>
            {dashboardData?.assignmentsError && !dashboardData?.assignments ? (
              <div className="text-sm font-medium text-[#F87171]">Data Unavailable</div>
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl sm:text-3xl font-semibold font-geist-mono tabular-nums text-[#FAFAFA]">
                    {metrics.committedAssignmentsCount}
                  </span>
                  <span className="text-xs text-[#A3A3A3]">Committed Plans</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[11px] font-geist-mono">
                  <span className="text-[#FBBF24]">
                    {metrics.proposedAssignmentsCount} Proposed Review
                  </span>
                  <span className="text-[#333333]">·</span>
                  <span className={metrics.unservedCount > 0 ? 'text-[#FB923C]' : 'text-[#8A8A8A]'}>
                    {metrics.unservedCount} Unserved
                  </span>
                </div>
              </>
            )}
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#262626] flex items-center justify-between text-[11px] font-geist-mono">
            <span className="text-[#8A8A8A]">Manual Commit Gate</span>
            <Link
              className="text-[#2DD4BF] hover:underline inline-flex items-center gap-1"
              href="/operator/assignments"
            >
              <span>Review Plans</span>
              <IconChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* KPI 4: Shelter Capacity & Open-Meteo Hydrology */}
        <div className="bg-[#141414] border border-[#262626] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-geist-mono uppercase tracking-wider text-[#8A8A8A]">
              Shelters & River Context
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-geist-mono bg-[#1C1C1C] text-[#A3A3A3] border border-[#333333]">
              {metrics.activeSheltersCount} SHELTERS
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-semibold font-geist-mono tabular-nums text-[#FAFAFA]">
                {dashboardData?.sheltersError && !dashboardData?.shelters
                  ? '—'
                  : metrics.availableShelterBeds}
              </span>
              <span className="text-xs text-[#A3A3A3]">
                / {metrics.totalShelterCapacity} Beds Open
              </span>
            </div>
            <div className="mt-1.5 text-[11px] font-geist-mono text-[#A3A3A3] truncate tabular-nums">
              {forecastContext
                ? `Discharge: ${forecastContext.currentDischargeM3S ?? 'N/A'} ${forecastContext.variable?.unit || 'm³/s'} (${forecastContext.riskCategory || forecastContext.freshness})`
                : forecastStatus === 'INITIAL_LOADING'
                  ? 'Fetching Open-Meteo context...'
                  : forecastError
                    ? 'Open-Meteo context unavailable'
                    : 'Open-Meteo river context'}
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-[#262626] flex items-center justify-between text-[11px] font-geist-mono">
            <span className="text-[#FBBF24]">Experimental Hydrology</span>
            <Link
              className="text-[#2DD4BF] hover:underline inline-flex items-center gap-1"
              href="/operator/map"
            >
              <span>Inspect Map</span>
              <IconChevronRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </section>

      {/* PRIMARY BENTO WORKSPACE (12 COLS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Embedded Tactical Map Preview + Open-Meteo Hydrology Card */}
        <section className="lg:col-span-7 space-y-6">
          <div className="bg-[#141414] border border-[#262626] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#262626] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <IconLiveMap className="w-4 h-4 text-[#2DD4BF]" />
                <h3 className="text-sm font-semibold text-[#FAFAFA]">
                  Delhi NCR Tactical Situation Preview
                </h3>
              </div>
              <Link
                className="text-xs font-medium text-[#2DD4BF] hover:underline inline-flex items-center gap-1"
                href="/operator/map"
              >
                <span>Open Full GIS Map</span>
                <IconExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="relative h-72 sm:h-80 w-full bg-[#0A0A0A]">
              <LeafletMapWrapper
                layers={PREVIEW_MAP_LAYERS}
                onSelectEntity={setPreviewSelectedEntity}
                requests={requests}
                selectedAssignment={metrics.latestAssignment}
                selectedEntity={previewSelectedEntity}
                stagedFleet={previewFleet}
                stagedShelters={previewShelters}
                tileTheme="dark"
                urgencyFilter="ALL"
              />
            </div>

            <div className="px-5 py-2.5 bg-[#1C1C1C]/60 border-t border-[#262626] flex flex-wrap items-center justify-between gap-2 text-[11px] font-geist-mono text-[#A3A3A3]">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#F87171]" />
                  <span>{requests.length} Distress Tickets</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#2DD4BF]" />
                  <span>{resources.length} Craft</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#4ADE80]" />
                  <span>{shelters.length} Shelters</span>
                </span>
              </div>
              <span className="text-[#8A8A8A]">WGS84 · Live DB Telemetry</span>
            </div>
          </div>

          {/* Experimental Hydrology & Discharge Context Card (API-Backed) */}
          <div className="bg-[#141414] border border-[#262626] rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#FAFAFA]">
                    Yamuna Flood & Discharge Context
                  </h3>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-geist-mono bg-[#FBBF24]/10 text-[#FBBF24] border border-[#FBBF24]/30 uppercase">
                    Experimental · Open-Meteo
                  </span>
                </div>
                <p className="text-[11px] text-[#8A8A8A] mt-0.5">
                  Contextual 7-day hydrological estimate from GET /forecast/context. Not official
                  CWC gauge telemetry.
                </p>
              </div>
              {forecastContext && (
                <span className="px-2 py-0.5 rounded bg-[#1C1C1C] border border-[#333333] text-[11px] font-geist-mono text-[#FAFAFA]">
                  {forecastContext.riskCategory} · {forecastContext.freshness}
                </span>
              )}
            </div>

            {forecastStatus === 'INITIAL_LOADING' && !forecastContext ? (
              <div className="h-24 flex items-center justify-center text-xs font-geist-mono text-[#8A8A8A]">
                Loading hydrological outlook...
              </div>
            ) : forecastError && !forecastContext ? (
              <div className="p-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs font-geist-mono text-[#8A8A8A]">
                Hydrological forecast context currently unavailable: {forecastError}
              </div>
            ) : forecastSeries.daily.length === 0 ? (
              <div className="p-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs font-geist-mono text-[#8A8A8A]">
                No daily discharge series returned for Delhi NCR coordinates.
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-2 pt-2 items-end h-28">
                {forecastSeries.daily.map((day) => {
                  const val = day.dischargeMeanM3S ?? day.dischargeMaxM3S ?? day.dischargeM3S ?? 0;
                  const heightPct = Math.max(
                    10,
                    Math.min(100, Math.round((val / forecastSeries.maxDischarge) * 100)),
                  );
                  return (
                    <div
                      key={day.date}
                      className="flex flex-col items-center gap-1.5 h-full justify-end"
                      title={`${day.date}: ${val.toFixed(1)} m³/s`}
                    >
                      <span className="text-[10px] font-geist-mono text-[#A3A3A3] tabular-nums">
                        {val.toFixed(0)}
                      </span>
                      <div className="w-full max-w-[36px] bg-[#1C1C1C] rounded-t-sm h-14 flex items-end overflow-hidden border border-[#262626]">
                        <div
                          className="w-full bg-[#2DD4BF]/70 transition-all"
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-geist-mono text-[#8A8A8A]">
                        {day.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right 5 Cols: Critical Triage Queue & Recent Operational Events */}
        <section className="lg:col-span-5 space-y-6">
          {/* Critical Triage Queue */}
          <div className="bg-[#141414] border border-[#262626] rounded-xl p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#262626]">
                <div className="flex items-center gap-2">
                  <IconRequests className="w-4 h-4 text-[#F87171]" />
                  <h3 className="text-sm font-semibold text-[#FAFAFA]">Critical Triage Queue</h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-geist-mono bg-[#1C1C1C] text-[#A3A3A3] border border-[#333333] tabular-nums">
                    {criticalTriageQueue.length} Shown
                  </span>
                </div>
                <Link
                  className="text-xs font-medium text-[#2DD4BF] hover:underline inline-flex items-center gap-1"
                  href="/operator/requests"
                >
                  <span>Full List ({metrics.totalRequests})</span>
                  <IconChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {isLoading && requests.length === 0 ? (
                <div className="space-y-2.5 py-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-16 rounded-lg bg-[#1C1C1C] animate-pulse" />
                  ))}
                </div>
              ) : criticalTriageQueue.length === 0 ? (
                <div className="p-8 text-center text-[#8A8A8A] space-y-2 border border-dashed border-[#262626] rounded-lg">
                  <IconCheck className="w-6 h-6 text-[#4ADE80] mx-auto" />
                  <h4 className="text-sm font-medium text-[#FAFAFA]">Triage Queue Clear</h4>
                  <p className="text-xs max-w-xs mx-auto">
                    No active rescue requests pending in database. New citizen distress calls appear
                    here automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {criticalTriageQueue.map((req) => (
                    <div
                      key={req.id}
                      className="p-3 rounded-lg border border-[#262626] bg-[#1C1C1C]/70 hover:bg-[#232323] transition-colors flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-geist-mono text-xs font-semibold text-[#FAFAFA]">
                            {req.id}
                          </span>
                          <UrgencyBadge urgency={req.urgency} />
                          <StatusBadge status={req.status || 'PENDING'} />
                          {req.medicalNeeds && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-geist-mono bg-[#F87171]/10 text-[#F87171] border border-[#F87171]/30 inline-flex items-center gap-1">
                              <IconMedical className="w-3 h-3" />
                              Medical
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#A3A3A3] line-clamp-1">
                          {req.notes || 'No caller notes provided.'}
                        </p>
                        <div className="text-[11px] text-[#8A8A8A] font-geist-mono tabular-nums">
                          <span>{req.peopleCount} pax</span> ·{' '}
                          <span>
                            {req.lat.toFixed(4)}, {req.lng.toFixed(4)}
                          </span>
                        </div>
                      </div>
                      <Link
                        className="self-end sm:self-center shrink-0 px-3 py-1.5 rounded-md bg-[#141414] border border-[#333333] hover:bg-[#FAFAFA] hover:text-[#0A0A0A] text-xs font-medium text-[#FAFAFA] transition-colors"
                        href={`/operator/requests?inspect=${encodeURIComponent(req.id)}`}
                      >
                        Inspect
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-[#262626] flex items-center justify-between text-[11px] font-geist-mono text-[#8A8A8A]">
              <span>Top {criticalTriageQueue.length} active non-duplicate</span>
              <span>PostGIS Verified</span>
            </div>
          </div>

          {/* Recent Operational Events Card */}
          <div className="bg-[#141414] border border-[#262626] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#262626]">
              <div className="flex items-center gap-2">
                <IconEvents className="w-4 h-4 text-[#2DD4BF]" />
                <h3 className="text-sm font-semibold text-[#FAFAFA]">Recent Operational Events</h3>
              </div>
              <div className="flex items-center gap-2">
                {dashboardData?.eventsStale && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-geist-mono bg-[#FBBF24]/10 text-[#FBBF24] border border-[#FBBF24]/30">
                    CACHED
                  </span>
                )}
                <Link
                  className="text-xs text-[#2DD4BF] font-medium hover:underline inline-flex items-center gap-1"
                  href="/operator/events"
                >
                  <span>All Events ({recentEvents.length})</span>
                  <IconChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {dashboardData?.eventsError && !dashboardData?.recentEvents ? (
              <div className="p-3 rounded-lg bg-[#F87171]/10 border border-[#F87171]/30 text-xs text-[#F87171]">
                Failed to load operational events: {dashboardData.eventsError}
              </div>
            ) : recentEvents.length === 0 ? (
              <p className="text-xs text-[#8A8A8A] py-4 text-center font-geist-mono">
                No recent operational events recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {recentEvents.slice(0, 4).map((evt) => (
                  <Link
                    className="p-2.5 rounded-lg bg-[#1C1C1C]/60 hover:bg-[#232323] border border-[#262626] text-xs flex items-center justify-between gap-3 transition-colors"
                    href="/operator/events"
                    key={evt.id}
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-[#FAFAFA] block truncate">{evt.type}</span>
                      <span className="text-[10px] text-[#8A8A8A] font-geist-mono truncate block">
                        {evt.entityType}: {evt.entityId}
                      </span>
                    </div>
                    <span className="text-[10px] font-geist-mono text-[#8A8A8A] shrink-0 tabular-nums">
                      {formatRegionTime(evt.recordedAt)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* LOWER SECTION: Authoritative Fleet Roster & Live Status Updates */}
      <ResourceStatusPanel
        error={resourcesError}
        isLoading={isLoading && dashboardData?.resources === null}
        isStale={resourcesStale}
        onResourceUpdated={() => void refresh()}
        resources={resources}
      />

      {/* Road Hazard Registration Modal */}
      <RoadBlockageModal
        isOpen={isRoadBlockageOpen}
        onClose={() => setIsRoadBlockageOpen(false)}
        onZoneCreated={() => void refresh()}
      />
    </div>
  );
}
