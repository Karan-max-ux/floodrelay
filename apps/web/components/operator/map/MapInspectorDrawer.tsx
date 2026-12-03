'use client';

import React from 'react';
import Link from 'next/link';
import type { ResourceRoute } from '@floodrelay/shared';
import type { SelectedMapEntity } from './LeafletMapCanvas';
import {
  type RouteDisplayMetrics,
  type RouteMode,
  formatDistanceKm,
  formatDurationMinutes,
  formatUnservedReason,
} from './routeDisplay';
import { formatRegionDateTime } from '@/lib/region';
import { UrgencyBadge } from '@/components/ui/UrgencyBadge';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  IconClose,
  IconInfo,
  IconMedical,
  IconFleet,
  IconAssignments,
  IconSearch,
  IconRefresh,
} from '@/components/operator/OperatorIcons';

export interface MapInspectorDrawerProps {
  selectedEntity: SelectedMapEntity;
  onClose: () => void;
  selectedResourceId?: string | null;
  onSelectResource?: (resourceId: string | null) => void;
  assignedRoute?: ResourceRoute | null;
  assignedResourceName?: string | null;
  assignedResourceType?: string | null;
  routeMetrics?: RouteDisplayMetrics | null;
  routeMode?: RouteMode;
  onPlanAssignment?: () => Promise<void> | void;
  isPlanningAssignment?: boolean;
  planningError?: { reason: string; message?: string } | null;
  hasPlannedRoute?: boolean;
}

export function MapInspectorDrawer({
  selectedEntity,
  onClose,
  selectedResourceId,
  onSelectResource,
  assignedRoute,
  assignedResourceName,
  assignedResourceType,
  routeMetrics,
  routeMode = 'ROAD',
  onPlanAssignment,
  isPlanningAssignment = false,
  planningError,
  hasPlannedRoute,
}: MapInspectorDrawerProps) {
  const isRouteAssigned = Boolean(
    assignedRoute && (hasPlannedRoute !== undefined ? hasPlannedRoute : true),
  );

  if (!selectedEntity) {
    return (
      <div className="p-8 text-center text-[#8A8A8A] text-xs space-y-2.5 my-auto">
        <div className="w-10 h-10 rounded-full bg-[#1C1C1C] border border-[#262626] flex items-center justify-center mx-auto">
          <IconSearch className="w-4 h-4 text-[#8A8A8A]" />
        </div>
        <p className="font-semibold text-[#FAFAFA]">Tactical Map Inspector</p>
        <p className="text-[11px] leading-relaxed">
          Click any distress ticket, rescue craft, or shelter marker on the map to inspect full
          telemetry and caller records.
        </p>
      </div>
    );
  }

  return (
    <div className="p-5 space-y-4 text-xs text-[#FAFAFA]">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#262626]">
        <div className="min-w-0">
          <span className="font-geist-mono text-[10px] uppercase tracking-wider text-[#2DD4BF] block">
            {selectedEntity.type === 'incident'
              ? 'DISTRESS TICKET'
              : selectedEntity.type === 'craft'
                ? 'SECTOR CRAFT ASSET'
                : 'RELIEF FACILITY'}
          </span>
          <h3 className="font-geist-mono text-sm font-semibold text-[#FAFAFA] truncate mt-0.5">
            {'id' in selectedEntity.item ? selectedEntity.item.id : 'Selected Asset'}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Inspector"
          className="p-1.5 rounded-md text-[#8A8A8A] hover:text-[#FAFAFA] hover:bg-[#1C1C1C] transition-colors shrink-0"
          title="Close Inspector"
        >
          <IconClose className="w-4 h-4" />
        </button>
      </div>

      {/* ------------------ INCIDENT DETAILS ------------------ */}
      {selectedEntity.type === 'incident' && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <UrgencyBadge urgency={selectedEntity.item.urgency} />
            <StatusBadge status={selectedEntity.item.status || 'PENDING'} />
            {selectedEntity.item.medicalNeeds && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-geist-mono bg-[#F87171]/10 text-[#F87171] border border-[#F87171]/30 font-semibold inline-flex items-center gap-1">
                <IconMedical className="w-3 h-3" />
                Medical Assistance Required
              </span>
            )}
          </div>

          {/* Assigned Mission Status & Route Telemetry */}
          {isRouteAssigned && assignedRoute ? (
            <div
              className="p-3 rounded-lg bg-[#1C1C1C] border border-[#38BDF8]/30 space-y-2"
              data-testid="active-route-card"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-geist-mono text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8] animate-pulse" />
                  Active Route Assigned
                </span>
                <span className="font-geist-mono text-[10px] font-medium px-2 py-0.5 rounded bg-[#141414] text-[#38BDF8] border border-[#38BDF8]/30">
                  {routeMode === 'DIRECT'
                    ? 'Direct / Air'
                    : routeMetrics?.source === 'OSRM'
                      ? 'OSRM Road Route'
                      : 'Straight-Line Vector'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <div className="p-2 rounded bg-[#141414] border border-[#262626]">
                  <span className="text-[10px] text-[#8A8A8A] block">Assigned Resource</span>
                  <span
                    className="font-semibold text-[#FAFAFA] text-xs block truncate"
                    title={assignedResourceName || assignedRoute.resourceId}
                  >
                    {assignedResourceName || assignedRoute.resourceId}
                  </span>
                  <span className="font-geist-mono text-[9px] text-[#2DD4BF] block mt-0.5">
                    {assignedResourceType || 'HIGH_WATER_VEHICLE'}
                  </span>
                </div>

                <div className="p-2 rounded bg-[#141414] border border-[#262626]">
                  <span className="text-[10px] text-[#8A8A8A] block">Mission Transit</span>
                  <span className="font-geist-mono font-semibold text-[#FAFAFA] text-xs block tabular-nums">
                    {routeMetrics
                      ? `${formatDistanceKm(routeMetrics.distanceKm)} · ${formatDurationMinutes(routeMetrics.durationMinutes)}`
                      : 'Calculating...'}
                  </span>
                  <span className="font-geist-mono text-[9px] text-[#8A8A8A] block mt-0.5">
                    {routeMetrics?.source === 'OSRM' ? 'Road Network' : 'Straight-Line Vector'}
                  </span>
                </div>
              </div>

              {onSelectResource && (
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onSelectResource(null)}
                    className="text-[10px] font-medium text-[#38BDF8] hover:underline inline-flex items-center gap-1"
                    title="Deselect this resource and hide its route"
                  >
                    <IconClose className="w-3 h-3" />
                    Deselect resource
                  </button>
                </div>
              )}
            </div>
          ) : planningError ? (
            <div
              className="p-3 rounded-lg bg-[#F87171]/10 border border-[#F87171]/30 text-[#F87171] space-y-1.5"
              data-testid="planning-error-notice"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[11px]">
                <IconInfo className="w-3.5 h-3.5 shrink-0" />
                <span>Resource Assignment Unavailable</span>
              </div>
              <p className="text-[11px] text-[#FAFAFA]/85 leading-relaxed">
                {formatUnservedReason(planningError.reason, planningError.message)}
              </p>
              <div className="font-geist-mono text-[10px] text-[#F87171]/90">
                Constraint: {planningError.reason}
              </div>
            </div>
          ) : selectedResourceId ? (
            <div
              className="p-3 rounded-lg bg-[#FBBF24]/10 border border-[#FBBF24]/30 text-[#FBBF24] flex items-start gap-2.5"
              data-testid="no-route-available-notice"
            >
              <IconInfo className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-semibold text-[11px]">
                  No route available for this request and resource.
                </div>
                <div className="text-[10px] text-[#FAFAFA]/80">
                  The selected resource ({assignedResourceName || selectedResourceId}) has no active
                  rescue route connecting to ticket {selectedEntity.item.id}.
                </div>
              </div>
            </div>
          ) : (
            <div
              className="p-3 rounded-lg bg-[#2DD4BF]/10 border border-[#2DD4BF]/30 text-[#2DD4BF] flex items-start gap-2.5"
              data-testid="no-route-assigned-prompt"
            >
              <IconAssignments className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-semibold text-[11px]">No rescue route assigned yet</div>
                <div className="text-[10px] text-[#FAFAFA]/80 leading-relaxed">
                  No route assigned to this request yet. Click Plan Assignment below to calculate
                  rescue mission.
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626]">
              <span className="text-[10px] text-[#8A8A8A] block">Headcount Awaiting Rescue</span>
              <span className="font-geist-mono font-semibold text-[#FAFAFA] text-sm tabular-nums">
                {selectedEntity.item.peopleCount} Passengers
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626]">
              <span className="text-[10px] text-[#8A8A8A] block">Intake Provenance</span>
              <span
                className={`inline-flex items-center font-geist-mono font-semibold text-[10px] px-1.5 py-0.5 rounded mt-1 border ${
                  selectedEntity.item.source === 'SIMULATED'
                    ? 'bg-[#FBBF24]/10 text-[#FBBF24] border-[#FBBF24]/30'
                    : 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30'
                }`}
              >
                {selectedEntity.item.source === 'SIMULATED' ? 'SIMULATED' : 'REAL / REPORTED'}
              </span>
            </div>
          </div>

          <div>
            <span className="text-[10px] uppercase font-geist-mono text-[#8A8A8A] block mb-1">
              Precise Geographic Coordinates
            </span>
            <div className="p-2.5 rounded-lg bg-[#1C1C1C] font-geist-mono text-[#FAFAFA] border border-[#262626] tabular-nums">
              {selectedEntity.item.lat.toFixed(6)}° N,{' '}
              {Math.abs(selectedEntity.item.lng).toFixed(6)}°{' '}
              {selectedEntity.item.lng >= 0 ? 'E' : 'W'}
            </div>
          </div>

          <div>
            <span className="text-[10px] uppercase font-geist-mono text-[#8A8A8A] block mb-1">
              Caller Situation &amp; Notes
            </span>
            <p className="p-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-[#FAFAFA] leading-relaxed">
              {selectedEntity.item.notes || 'No specific caller instructions logged.'}
            </p>
          </div>

          {selectedEntity.item.isFlaggedDuplicate && (
            <div className="p-3 rounded-lg bg-[#FBBF24]/10 border border-[#FBBF24]/30 text-[#FBBF24]">
              <div className="flex items-center gap-1.5 font-semibold text-[11px]">
                <IconInfo className="w-3.5 h-3.5 shrink-0" />
                <span>Potential Duplicate Report</span>
              </div>
              <p className="text-[11px] mt-1 text-[#FAFAFA]/85">
                Proximity match with ticket #
                {selectedEntity.item.duplicateOfId || 'associated ticket'}.
              </p>
            </div>
          )}

          <div>
            <span className="text-[10px] uppercase font-geist-mono text-[#8A8A8A] block mb-1">
              Logged Timestamp (IST)
            </span>
            <div className="p-2.5 rounded-lg bg-[#1C1C1C] font-geist-mono text-[#FAFAFA] text-[11px] border border-[#262626] tabular-nums">
              {selectedEntity.item.createdAt
                ? formatRegionDateTime(selectedEntity.item.createdAt)
                : 'Unknown'}
            </div>
          </div>
        </div>
      )}

      {/* ------------------ CRAFT DETAILS ------------------ */}
      {selectedEntity.type === 'craft' && (
        <div className="space-y-3.5">
          <div
            className={`p-3 rounded-lg border text-[#FAFAFA] ${
              selectedEntity.item.source === 'REAL'
                ? 'bg-[#4ADE80]/10 border-[#4ADE80]/30'
                : 'bg-[#FBBF24]/10 border-[#FBBF24]/30'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-xs flex items-center gap-1.5">
                <IconFleet className="w-4 h-4 text-[#2DD4BF]" />
                <span>{selectedEntity.item.name}</span>
              </div>
              <span
                className={`font-geist-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#1C1C1C] border shrink-0 ${
                  selectedEntity.item.source === 'REAL'
                    ? 'text-[#4ADE80] border-[#4ADE80]/30'
                    : 'text-[#FBBF24] border-[#FBBF24]/30'
                }`}
              >
                {selectedEntity.item.source || 'SIMULATED'}
              </span>
            </div>
            <div className="text-[11px] text-[#A3A3A3] mt-1">
              {selectedEntity.item.source === 'REAL'
                ? `Authoritative PostgreSQL Fleet Asset • Status: ${selectedEntity.item.status}`
                : 'Delhi–Yamuna Floodplain operational reference asset'}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626]">
              <span className="text-[10px] text-[#8A8A8A] block">Passenger Cap</span>
              <span className="font-geist-mono font-semibold text-[#FAFAFA] text-sm tabular-nums">
                {selectedEntity.item.capacity} Pax
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626]">
              <span className="text-[10px] text-[#8A8A8A] block">Max Transit Speed</span>
              <span className="font-geist-mono font-semibold text-[#FAFAFA] text-sm tabular-nums">
                {selectedEntity.item.speedKmH} km/h
              </span>
            </div>
          </div>

          <div>
            <span className="text-[10px] uppercase font-geist-mono text-[#8A8A8A] block mb-1">
              Staging Depot Location
            </span>
            <div className="p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626]">
              <div className="font-medium text-[#FAFAFA]">{selectedEntity.item.depotName}</div>
              <div className="font-geist-mono text-[11px] text-[#8A8A8A] mt-0.5 tabular-nums">
                {selectedEntity.item.lat.toFixed(4)}° N,{' '}
                {Math.abs(selectedEntity.item.lng).toFixed(4)}°{' '}
                {selectedEntity.item.lng >= 0 ? 'E' : 'W'}
              </div>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626] text-[11px] text-[#A3A3A3]">
            {selectedEntity.item.source === 'REAL' ? (
              <>
                <span className="font-semibold block text-[#FAFAFA]">
                  Provenance Notice (REAL):
                </span>
                <span>
                  Authoritative rescue asset loaded from PostgreSQL fleet inventory (Current
                  Status: {selectedEntity.item.status}).
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold block text-[#FAFAFA]">
                  Provenance Notice (SIMULATED):
                </span>
                <span>
                  Synthetic reference fleet marker from the Delhi–Yamuna demonstration scenario. Not
                  linked to live field transponders, official NDRF units, or authoritative
                  PostgreSQL fleet inventory.
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* ------------------ SHELTER DETAILS ------------------ */}
      {selectedEntity.type === 'shelter' && (
        <div className="space-y-3.5">
          <div className="p-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-[#FAFAFA]">
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-xs">{selectedEntity.item.name}</div>
              <span
                className={`font-geist-mono text-[10px] font-semibold px-1.5 py-0.5 rounded border shrink-0 ${
                  selectedEntity.item.source === 'REAL'
                    ? 'bg-[#4ADE80]/10 text-[#4ADE80] border-[#4ADE80]/30'
                    : 'bg-[#FBBF24]/10 text-[#FBBF24] border-[#FBBF24]/30'
                }`}
              >
                {selectedEntity.item.source || 'SIMULATED'}
              </span>
            </div>
            <div className="text-[11px] text-[#4ADE80] font-geist-mono mt-1">
              {selectedEntity.item.status}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626]">
              <span className="text-[10px] text-[#8A8A8A] block">Capacity Headroom</span>
              <span className="font-geist-mono font-semibold text-[#FAFAFA] text-sm tabular-nums">
                {selectedEntity.item.availableBeds} Beds
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626]">
              <span className="text-[10px] text-[#8A8A8A] block">Total Capacity</span>
              <span className="font-geist-mono font-semibold text-[#FAFAFA] text-sm tabular-nums">
                {selectedEntity.item.capacity} Beds
              </span>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626] text-[11px] text-[#A3A3A3]">
            {selectedEntity.item.source === 'REAL' ? (
              <>
                <span className="font-semibold block text-[#FAFAFA]">
                  Operational Relief Shelter (REAL):
                </span>
                <span>
                  Authoritative shelter record from PostgreSQL ({selectedEntity.item.availableBeds}{' '}
                  of {selectedEntity.item.capacity} beds available).
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold block text-[#FAFAFA]">
                  Unverified Reference Shelter (SIMULATED):
                </span>
                <span>
                  This marker represents a synthetic planning reference. FloodRelay does not verify
                  live shelter opening status, staffing, or real-time bed availability.
                </span>
              </>
            )}
          </div>

          <div>
            <span className="text-[10px] uppercase font-geist-mono text-[#8A8A8A] block mb-1">
              Shelter Coordinates
            </span>
            <div className="p-2.5 rounded-lg bg-[#1C1C1C] font-geist-mono text-[#FAFAFA] text-[11px] border border-[#262626] tabular-nums">
              {selectedEntity.item.lat.toFixed(6)}° N,{' '}
              {Math.abs(selectedEntity.item.lng).toFixed(6)}°{' '}
              {selectedEntity.item.lng >= 0 ? 'E' : 'W'}
            </div>
          </div>
        </div>
      )}

      {/* Incident Assignment Navigation Action */}
      {selectedEntity.type === 'incident' && (
        <div className="pt-3 border-t border-[#262626] space-y-2">
          {onPlanAssignment ? (
            <button
              type="button"
              onClick={onPlanAssignment}
              disabled={isPlanningAssignment}
              className="w-full py-2.5 px-4 rounded-lg bg-[#FAFAFA] hover:bg-[#E5E5E5] disabled:opacity-50 text-[#0A0A0A] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {isPlanningAssignment ? (
                <IconRefresh className="w-3.5 h-3.5 animate-spin" />
              ) : isRouteAssigned ? (
                <IconRefresh className="w-3.5 h-3.5" />
              ) : (
                <IconAssignments className="w-3.5 h-3.5" />
              )}
              <span>
                {isPlanningAssignment
                  ? 'Generating Mission Plan...'
                  : isRouteAssigned
                    ? 'Re-plan Assignment'
                    : 'Plan Assignment'}
              </span>
            </button>
          ) : (
            <Link
              href="/operator/assignments"
              className="w-full py-2.5 px-4 rounded-lg bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <IconAssignments className="w-3.5 h-3.5" />
              <span>Plan Assignment</span>
            </Link>
          )}

          <p className="text-[11px] text-[#8A8A8A] leading-relaxed">
            Plans are proposed on the Assignments page and must be reviewed and committed by an
            operator.
          </p>
        </div>
      )}
    </div>
  );
}
