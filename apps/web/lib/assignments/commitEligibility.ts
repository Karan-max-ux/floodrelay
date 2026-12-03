import { ApiClientError } from '@/lib/api/errors';
import type { AssignmentRecord } from '@/lib/api/types';

export interface SafetyChecklistState {
  draftClearance: boolean;
  shelterCapacity: boolean;
  medicalProtocol: boolean;
}

export const INITIAL_SAFETY_CHECKLIST: SafetyChecklistState = {
  draftClearance: false,
  shelterCapacity: false,
  medicalProtocol: false,
};

export interface AssignmentCommitEligibility {
  isProposed: boolean;
  isSimulatedPlan: boolean;
  simulatedReasons: string[];
  hasRoutesWithStops: boolean;
  allChecked: boolean;
  canCommitPlan: boolean;
  blockingReason: string | null;
}

export function getSimulatedPlanReasons(plan: AssignmentRecord): string[] {
  const reasons: string[] = [];

  if (plan.hasSimulatedResources) {
    reasons.push('simulated fleet resource(s)');
  }
  if (plan.hasSimulatedRequests) {
    reasons.push('simulated citizen request(s)');
  }
  if (plan.hasSimulatedShelters) {
    reasons.push('simulated destination shelter(s)');
  }
  if (plan.hasUnresolvedProvenance) {
    reasons.push('unresolved entity provenance');
  }

  if (reasons.length === 0 && (plan.provenance === 'SIMULATED' || plan.provenance === 'MIXED')) {
    reasons.push(`${plan.provenance.toLowerCase()} scenario provenance`);
  }

  return reasons;
}

export function hasValidRouteStops(plan: AssignmentRecord): boolean {
  const routes = plan.routes ?? [];
  if (routes.some((route) => Array.isArray(route.stops) && route.stops.length > 0)) {
    return true;
  }
  return Array.isArray(plan.stops) && plan.stops.length > 0;
}

export function evaluateAssignmentCommitEligibility(input: {
  plan: AssignmentRecord;
  canCommit: boolean;
  checklist: SafetyChecklistState;
}): AssignmentCommitEligibility {
  const { plan, canCommit, checklist } = input;
  const isProposed = plan.status === 'PROPOSED';
  const simulatedReasons = getSimulatedPlanReasons(plan);
  const isSimulatedPlan =
    plan.provenance === 'SIMULATED' || plan.provenance === 'MIXED' || simulatedReasons.length > 0;
  const hasRoutesWithStops = hasValidRouteStops(plan);
  const allChecked =
    checklist.draftClearance && checklist.shelterCapacity && checklist.medicalProtocol;

  const canCommitPlan =
    isProposed && canCommit && !isSimulatedPlan && hasRoutesWithStops && allChecked;

  let blockingReason: string | null = null;
  if (!isProposed) {
    blockingReason = 'This assignment plan has already been committed and frozen.';
  } else if (!canCommit) {
    blockingReason = 'Dispatcher or Admin authorization is required to commit assignment plans.';
  } else if (isSimulatedPlan) {
    blockingReason = `Operational commitment blocked: plan includes ${simulatedReasons.join(', ')}. Live commits require REAL fleet assets, REPORTED requests, and REAL active shelters.`;
  } else if (!hasRoutesWithStops) {
    blockingReason = 'Cannot commit an assignment plan with zero route stops.';
  } else if (!allChecked) {
    blockingReason = 'Acknowledge all 3 checklist safety items before committing.';
  }

  return {
    isProposed,
    isSimulatedPlan,
    simulatedReasons,
    hasRoutesWithStops,
    allChecked,
    canCommitPlan,
    blockingReason,
  };
}

export function formatCommitErrorMessage(err: unknown): string {
  if (err instanceof ApiClientError) {
    switch (err.code) {
      case 'ALREADY_COMMITTED':
      case 'VERSION_CONFLICT':
        return 'Version Conflict (409): This assignment plan has already been committed or modified by another operator. Please refresh to load the latest state.';
      case 'REQUEST_ALREADY_ASSIGNED':
        return 'One or more requests in this plan have already been assigned to another plan. Please generate a fresh proposal.';
      case 'REQUEST_NOT_FOUND':
        return `Request Not Found (409): ${err.message}`;
      case 'RESOURCE_ALREADY_COMMITTED':
        return `Resource Conflict (409): ${err.message}`;
      case 'SIMULATED_RESOURCE_FORBIDDEN':
        return 'Operational Commitment Forbidden (409): Cannot commit an assignment plan containing simulated resources in operational dispatch mode. Ensure all plan assets are authentic registered operational vehicles.';
      case 'SIMULATED_REQUEST_FORBIDDEN':
        return 'Operational Commitment Forbidden (409): Cannot commit an assignment plan containing simulated requests in operational dispatch mode. Operational plans must serve authentic reported requests.';
      case 'SIMULATED_SHELTER_FORBIDDEN':
        return 'Operational Commitment Forbidden (409): Cannot commit an assignment plan containing simulated destination shelters in operational dispatch mode. Ensure all drop-off destinations are authentic registered emergency shelters.';
      case 'SHELTER_UNAVAILABLE':
        return `Shelter Unavailable (409): ${err.message}`;
      case 'SHELTER_NOT_FOUND':
        return `Shelter Not Found (409): ${err.message}`;
      case 'SHELTER_CAPACITY_EXCEEDED':
        return `Shelter Capacity Exceeded (409): ${err.message}`;
      case 'RESOURCE_UNAVAILABLE':
        return `Resource Unavailable (409): ${err.message}`;
      case 'RESOURCE_NOT_FOUND':
        return `Resource Not Found (409): ${err.message}`;
      case 'OUTSIDE_SERVICE_AREA':
        return `Service Area Violation (422): ${err.message}`;
      case 'SERVICE_AREA_UNAVAILABLE':
        return `Service Area Verification Unavailable (503): ${err.message}`;
      case 'IMPERSONATION_FORBIDDEN':
      case 'FORBIDDEN':
        return `Authorization Denied (${err.statusCode}): ${err.message}`;
      default:
        if (err.statusCode === 409) {
          return (
            err.message ||
            'Conflict (409): This assignment plan could not be committed due to a state conflict. Please refresh and try again.'
          );
        }
        return err.message || 'Failed to commit assignment plan.';
    }
  }

  return (err as Error)?.message || 'Failed to commit assignment plan.';
}
