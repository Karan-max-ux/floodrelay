import type { RescueRequest, RescueResource, Shelter } from '@floodrelay/shared';
import type { StagedAsset, StagedShelter } from './LeafletMapCanvas';
import { STAGED_SECTOR_FLEET, STAGED_SECTOR_SHELTERS } from '@/lib/fixtures/mapReferenceData';

export type MapResourceLoadState = 'loading' | 'loaded' | 'error';

export type ProvenanceSummaryKind = 'REAL' | 'SIMULATED' | 'MIXED' | 'NONE';

export interface FleetProvenanceLabels {
  kind: ProvenanceSummaryKind;
  layerLabel: string;
  legendLabel: string;
  badgeLabel: string;
}

export interface ShelterProvenanceLabels {
  kind: ProvenanceSummaryKind;
  layerLabel: string;
  legendLabel: string;
  badgeLabel: string;
}

export interface MissingPlanRequestOutcome {
  reason: string;
  message: string;
  shouldClearSelection: boolean;
}

/**
 * Maps authoritative backend RescueResource records to map StagedAsset markers
 * while preserving real database provenance and status.
 */
export function mapLiveResourcesToAssets(resources: RescueResource[]): StagedAsset[] {
  return resources.map((r) => ({
    id: r.id,
    name: r.name || r.id,
    type: r.type,
    capacity: r.capacity,
    speedKmH: r.speedKmH || (r.type === 'BOAT' ? 25 : 30),
    lat: r.lat,
    lng: r.lng,
    status: r.status,
    depotName: r.source === 'SIMULATED' ? `${r.name || r.id} (Demo Depot)` : `${r.name || r.id} Staging`,
    source: r.source || 'REAL',
  }));
}

/**
 * Maps authoritative backend Shelter records to map StagedShelter markers.
 */
export function mapLiveSheltersToMapShelters(shelters: Shelter[]): StagedShelter[] {
  return shelters.map((s) => ({
    id: s.id,
    name: s.name,
    lat: s.lat,
    lng: s.lng,
    capacity: s.capacity,
    availableBeds: Math.max(0, s.capacity - (s.currentOccupancy || 0)),
    status:
      s.source === 'SIMULATED'
        ? 'Simulated Reference — Unverified Capacity (Demo Only)'
        : 'Operational',
    source: (s.source as 'SIMULATED' | 'REAL') || 'REAL',
  }));
}

/**
 * Resolves displayed fleet and shelters without silently masking API errors or empty DB states
 * behind simulated fallback fixtures. Demo fallback markers are included only when explicitly requested.
 */
export function resolveMapFleetAndShelters(params: {
  liveFleet: StagedAsset[];
  fleetLoadState: MapResourceLoadState;
  liveShelters: StagedShelter[];
  sheltersLoadState: MapResourceLoadState;
  showDemoFallback?: boolean;
}): {
  fleet: StagedAsset[];
  shelters: StagedShelter[];
  isUsingDemoFleetFallback: boolean;
  isUsingDemoShelterFallback: boolean;
} {
  const {
    liveFleet,
    fleetLoadState,
    liveShelters,
    sheltersLoadState,
    showDemoFallback = false,
  } = params;

  const isUsingDemoFleetFallback = showDemoFallback && fleetLoadState !== 'loaded';
  const isUsingDemoShelterFallback = showDemoFallback && sheltersLoadState !== 'loaded';

  const fleet =
    fleetLoadState === 'loaded' ? liveFleet : isUsingDemoFleetFallback ? STAGED_SECTOR_FLEET : [];

  const shelters =
    sheltersLoadState === 'loaded'
      ? liveShelters
      : isUsingDemoShelterFallback
        ? STAGED_SECTOR_SHELTERS
        : [];

  return {
    fleet,
    shelters,
    isUsingDemoFleetFallback,
    isUsingDemoShelterFallback,
  };
}

function summarizeSourceKind(items: Array<{ source?: string }>): ProvenanceSummaryKind {
  if (items.length === 0) return 'NONE';
  let hasReal = false;
  let hasSimulated = false;
  for (const item of items) {
    if (item.source === 'SIMULATED') {
      hasSimulated = true;
    } else {
      hasReal = true;
    }
  }
  if (hasReal && hasSimulated) return 'MIXED';
  if (hasSimulated) return 'SIMULATED';
  return 'REAL';
}

/**
 * Computes accurate layer and legend labels for the currently displayed fleet.
 */
export function getFleetProvenanceLabels(fleet: StagedAsset[]): FleetProvenanceLabels {
  const kind = summarizeSourceKind(fleet);
  switch (kind) {
    case 'REAL':
      return {
        kind,
        layerLabel: 'Active Fleet',
        legendLabel: 'Active Rescue Fleet [REAL]',
        badgeLabel: 'REAL',
      };
    case 'SIMULATED':
      return {
        kind,
        layerLabel: 'Reference Fleet',
        legendLabel: 'Reference Fleet [SIMULATED]',
        badgeLabel: 'SIMULATED',
      };
    case 'MIXED':
      return {
        kind,
        layerLabel: 'Fleet (Mixed)',
        legendLabel: 'Rescue Fleet [REAL / SIMULATED]',
        badgeLabel: 'MIXED',
      };
    default:
      return {
        kind: 'NONE',
        layerLabel: 'Rescue Fleet',
        legendLabel: 'Rescue Fleet (None Loaded)',
        badgeLabel: 'NONE',
      };
  }
}

/**
 * Computes accurate layer and legend labels for the currently displayed shelters.
 */
export function getShelterProvenanceLabels(shelters: StagedShelter[]): ShelterProvenanceLabels {
  const kind = summarizeSourceKind(shelters);
  switch (kind) {
    case 'REAL':
      return {
        kind,
        layerLabel: 'Relief Shelters',
        legendLabel: 'Operational Shelters [REAL]',
        badgeLabel: 'REAL',
      };
    case 'SIMULATED':
      return {
        kind,
        layerLabel: 'Reference Shelters',
        legendLabel: 'Reference Shelter [SIMULATED · Unverified]',
        badgeLabel: 'SIMULATED',
      };
    case 'MIXED':
      return {
        kind,
        layerLabel: 'Relief Shelters',
        legendLabel: 'Relief Shelters [REAL / SIMULATED]',
        badgeLabel: 'MIXED',
      };
    default:
      return {
        kind: 'NONE',
        layerLabel: 'Relief Shelters',
        legendLabel: 'Relief Shelters (None Loaded)',
        badgeLabel: 'NONE',
      };
  }
}

/**
 * Determines why a selected request was absent from both proposed.routes and proposed.unserved
 * after inspecting the refreshed request list from the API.
 */
export function resolveMissingPlanRequestOutcome(
  requestId: string,
  freshRequests: RescueRequest[],
): MissingPlanRequestOutcome {
  const freshReq = freshRequests.find((r) => r.id === requestId);
  if (!freshReq) {
    return {
      reason: 'REQUEST_NOT_FOUND',
      message: `Request #${requestId} no longer exists in the database. Stale selection has been cleared.`,
      shouldClearSelection: true,
    };
  }

  if (freshReq.isFlaggedDuplicate) {
    return {
      reason: 'REQUEST_FLAGGED_DUPLICATE',
      message: `Request #${requestId} is flagged as a duplicate${freshReq.duplicateOfId ? ` of #${freshReq.duplicateOfId}` : ''} and is excluded from solver planning.`,
      shouldClearSelection: false,
    };
  }

  if (freshReq.status !== 'PENDING') {
    return {
      reason: 'REQUEST_NOT_PENDING',
      message: `Request #${requestId} currently has status ${freshReq.status}; only PENDING requests are included in new solver proposals.`,
      shouldClearSelection: false,
    };
  }

  return {
    reason: 'REQUEST_EXCLUDED_BY_SOLVER',
    message: `Request #${requestId} is PENDING but was not returned in this solver proposal. Refresh map data and check operational eligibility.`,
    shouldClearSelection: false,
  };
}
