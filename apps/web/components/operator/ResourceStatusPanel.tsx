'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import type { RescueResource, ResourceStatus } from '@floodrelay/shared';
import { apiClient } from '@/lib/api/client';
import { useOperatorAuth } from '@/lib/auth/OperatorAuthContext';
import { hasPermission } from '@/lib/auth/permissions';
import { IconClose, IconExternalLink, IconFleet, IconInfo, IconClock } from './OperatorIcons';

export interface ResourceStatusPanelProps {
  resources: RescueResource[];
  isLoading?: boolean;
  error?: string | null;
  isStale?: boolean;
  onResourceUpdated?: () => void;
  className?: string;
}

export function ResourceStatusPanel({
  resources,
  isLoading = false,
  error = null,
  isStale = false,
  onResourceUpdated,
  className = '',
}: ResourceStatusPanelProps) {
  const { operator } = useOperatorAuth();
  const canManageStatus = hasPermission(operator, 'MANAGE_RESOURCE_STATUS');

  const [selectedResource, setSelectedResource] = useState<RescueResource | null>(null);
  const [targetStatus, setTargetStatus] = useState<ResourceStatus>('AVAILABLE');
  const [reason, setReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [mutationSuccess, setMutationSuccess] = useState<string | null>(null);

  const [directResourceId, setDirectResourceId] = useState<string>('');
  const [directStatus, setDirectStatus] = useState<ResourceStatus>('AVAILABLE');
  const [directReason, setDirectReason] = useState<string>('');
  const [isDirectSubmitting, setIsDirectSubmitting] = useState<boolean>(false);
  const [directError, setDirectError] = useState<string | null>(null);
  const [directSuccess, setDirectSuccess] = useState<string | null>(null);
  const [showDirectForm, setShowDirectForm] = useState<boolean>(false);

  const isSimulatedResource = (res: RescueResource) => {
    return res.source === 'SIMULATED';
  };

  const handleOpenDialog = (res: RescueResource) => {
    if (isSimulatedResource(res)) {
      return;
    }
    setSelectedResource(res);
    setTargetStatus(res.status);
    setReason('');
    setMutationError(null);
    setMutationSuccess(null);
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResource || !canManageStatus) return;

    if (isSimulatedResource(selectedResource)) {
      setMutationError(
        'Mutations against simulated reference assets are blocked. Status updates must target authentic database vehicle IDs.',
      );
      return;
    }

    setIsSubmitting(true);
    setMutationError(null);
    setMutationSuccess(null);

    try {
      const result = await apiClient.updateResourceStatus(selectedResource.id, {
        status: targetStatus,
        reason: reason.trim() || undefined,
      });

      setMutationSuccess(
        `Resource "${result.resource.name || selectedResource.id}" status updated to ${result.resource.status}.`,
      );
      onResourceUpdated?.();
      setTimeout(() => {
        setSelectedResource(null);
      }, 1500);
    } catch (err) {
      setMutationError((err as Error).message || 'Failed to update resource status');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDirectStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = directResourceId.trim();
    if (!cleanId || !canManageStatus) return;

    const knownResource = resources.find((r) => r.id === cleanId);
    if (knownResource && isSimulatedResource(knownResource)) {
      setDirectError(
        'Mutations against simulated resources are blocked. Enter an authentic operational resource ID.',
      );
      return;
    }

    setIsDirectSubmitting(true);
    setDirectError(null);
    setDirectSuccess(null);

    try {
      const result = await apiClient.updateResourceStatus(cleanId, {
        status: directStatus,
        reason: directReason.trim() || undefined,
      });

      setDirectSuccess(
        `Resource "${result.resource.name || cleanId}" status updated to ${result.resource.status}.`,
      );
      onResourceUpdated?.();
      setDirectReason('');
      setTimeout(() => {
        setDirectSuccess(null);
      }, 3000);
    } catch (err) {
      setDirectError((err as Error).message || 'Failed to update operational resource status');
    } finally {
      setIsDirectSubmitting(false);
    }
  };

  const getStatusBadge = (status: ResourceStatus) => {
    switch (status) {
      case 'AVAILABLE':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-geist-mono font-semibold bg-[#4ADE80]/10 text-[#4ADE80] border border-[#4ADE80]/30">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80]" />
            AVAILABLE
          </span>
        );
      case 'ASSIGNED':
      case 'EN_ROUTE':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-geist-mono font-semibold bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/30">
            <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8] animate-pulse" />
            {status}
          </span>
        );
      case 'MAINTENANCE':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-geist-mono font-semibold bg-[#FBBF24]/10 text-[#FBBF24] border border-[#FBBF24]/30">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FBBF24]" />
            MAINTENANCE
          </span>
        );
      case 'OFFLINE':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-geist-mono font-semibold bg-[#F87171]/10 text-[#F87171] border border-[#F87171]/30">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F87171]" />
            OFFLINE
          </span>
        );
    }
  };

  return (
    <div
      className={`bg-[#141414] border border-[#262626] rounded-xl p-5 space-y-4 text-[#FAFAFA] ${className}`}
      data-testid="resource-status-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#262626]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1C1C1C] border border-[#262626] flex items-center justify-center">
            <IconFleet className="w-4 h-4 text-[#2DD4BF]" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#FAFAFA]">Rescue Fleet & Resource Roster</h3>
            <span className="text-[10px] font-geist-mono text-[#4ADE80] uppercase tracking-wider font-semibold">
              [AUTHORITATIVE ROSTER]
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/operator/fleet"
            className="text-xs font-medium px-2.5 py-1.5 rounded-md bg-[#1C1C1C] border border-[#262626] text-[#FAFAFA] hover:bg-[#232323] hover:border-[#333333] transition-colors inline-flex items-center gap-1.5"
            data-testid="manage-fleet-link"
          >
            <span>Manage Fleet</span>
            <IconExternalLink className="w-3.5 h-3.5 text-[#8A8A8A]" />
          </Link>
          {canManageStatus && (
            <button
              className="text-xs font-medium px-2.5 py-1.5 rounded-md border border-[#333333] bg-[#141414] text-[#A3A3A3] hover:text-[#FAFAFA] hover:bg-[#1C1C1C] transition-colors inline-flex items-center gap-1.5"
              onClick={() => setShowDirectForm(!showDirectForm)}
              type="button"
            >
              <span>{showDirectForm ? 'Hide Override Form' : 'Direct DB ID Override'}</span>
            </button>
          )}
          {!canManageStatus && (
            <span className="text-[11px] font-geist-mono text-[#8A8A8A] bg-[#1C1C1C] border border-[#262626] px-2 py-1 rounded">
              Role ({operator?.role || 'OPERATOR'}): View Only
            </span>
          )}
        </div>
      </div>

      {/* Connection Error Banner */}
      {error && (
        <div
          className="p-3 bg-[#F87171]/10 border border-[#F87171]/30 rounded-lg text-xs text-[#F87171] flex items-start gap-2.5"
          role="alert"
        >
          <IconInfo className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-semibold">Resource Inventory Connection Error</div>
            <p className="text-[#FAFAFA]/80 leading-relaxed text-[11px]">{error}</p>
          </div>
        </div>
      )}

      {/* Stale Cache Notice */}
      {!error && isStale && (
        <div className="p-2.5 bg-[#FBBF24]/10 border border-[#FBBF24]/30 rounded-lg text-xs text-[#FBBF24] flex items-center gap-2">
          <IconClock className="w-4 h-4 shrink-0" />
          <span className="text-[11px]">
            Displaying cached resource roster. Reconnecting to live inventory...
          </span>
        </div>
      )}

      {/* Direct DB Resource Status Override Form */}
      {showDirectForm && canManageStatus && (
        <form
          className="p-4 bg-[#1C1C1C] border border-[#333333] rounded-xl space-y-3"
          onSubmit={handleDirectStatusUpdate}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-[11px] font-semibold text-[#FAFAFA] uppercase tracking-wider font-geist-mono">
              Authoritative Operational Resource Status Override
            </h4>
            <span className="text-[10px] text-[#8A8A8A] font-geist-mono">
              PATCH /operations/resources/:id/status
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[#A3A3A3]" htmlFor="directIdInput">
                Database Resource ID (UUID)
              </label>
              <input
                className="w-full h-9 px-2.5 rounded-lg bg-[#141414] border border-[#262626] text-xs font-geist-mono text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40 placeholder:text-[#8A8A8A]"
                id="directIdInput"
                onChange={(e) => setDirectResourceId(e.target.value)}
                placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
                required
                type="text"
                value={directResourceId}
              />
            </div>

            <div className="space-y-1">
              <label
                className="text-[11px] font-medium text-[#A3A3A3]"
                htmlFor="directStatusSelect"
              >
                Target Status
              </label>
              <select
                className="w-full h-9 px-2.5 rounded-lg bg-[#141414] border border-[#262626] text-xs font-medium text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40"
                id="directStatusSelect"
                onChange={(e) => setDirectStatus(e.target.value as ResourceStatus)}
                value={directStatus}
              >
                <option value="AVAILABLE">AVAILABLE (Ready)</option>
                <option value="MAINTENANCE">MAINTENANCE (Servicing)</option>
                <option value="OFFLINE">OFFLINE (Unavailable)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[#A3A3A3]" htmlFor="directReasonInput">
                Operational Reason
              </label>
              <input
                className="w-full h-9 px-2.5 rounded-lg bg-[#141414] border border-[#262626] text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40 placeholder:text-[#8A8A8A]"
                id="directReasonInput"
                onChange={(e) => setDirectReason(e.target.value)}
                placeholder="e.g. Returning from Yamuna floodplain sector"
                type="text"
                value={directReason}
              />
            </div>
          </div>

          {directError && (
            <div className="p-2.5 bg-[#F87171]/10 border border-[#F87171]/30 rounded-lg text-xs text-[#F87171]">
              {directError}
            </div>
          )}

          {directSuccess && (
            <div className="p-2.5 bg-[#4ADE80]/10 border border-[#4ADE80]/30 rounded-lg text-xs text-[#4ADE80]">
              {directSuccess}
            </div>
          )}

          <div className="flex justify-end">
            <button
              className="px-3.5 py-1.5 rounded-lg bg-[#FAFAFA] text-[#0A0A0A] text-xs font-semibold hover:bg-[#E5E5E5] transition-colors disabled:opacity-40 flex items-center gap-1.5"
              disabled={isDirectSubmitting || !directResourceId.trim()}
              type="submit"
            >
              {isDirectSubmitting ? (
                <>
                  <span className="w-3 h-3 border-2 border-[#0A0A0A]/30 border-t-[#0A0A0A] rounded-full animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <span>Dispatch Status Update</span>
              )}
            </button>
          </div>
        </form>
      )}

      {isLoading && resources.length === 0 ? (
        <div className="py-10 text-center text-[#8A8A8A] font-geist-mono text-xs flex flex-col items-center justify-center gap-2">
          <div className="w-5 h-5 border-2 border-[#262626] border-t-[#2DD4BF] rounded-full animate-spin" />
          <span>Loading authoritative rescue fleet roster...</span>
        </div>
      ) : resources.length === 0 ? (
        <div className="py-10 text-center text-[#8A8A8A] font-geist-mono text-xs border border-dashed border-[#262626] rounded-xl">
          No rescue resources registered in database.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#262626] text-[#8A8A8A] font-geist-mono text-[11px] uppercase tracking-wider">
                <th className="pb-2.5 pr-3 font-medium">Asset ID & Name</th>
                <th className="pb-2.5 px-3 font-medium">Type</th>
                <th className="pb-2.5 px-3 font-medium">Capacity</th>
                <th className="pb-2.5 px-3 font-medium">Speed</th>
                <th className="pb-2.5 px-3 font-medium">Status</th>
                <th className="pb-2.5 pl-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262626] font-geist-mono text-xs">
              {resources.map((res) => {
                const simulated = isSimulatedResource(res);
                return (
                  <tr className="hover:bg-[#1C1C1C]/70 transition-colors" key={res.id}>
                    <td className="py-3 pr-3">
                      <span className="block font-geist font-medium text-xs text-[#FAFAFA]">
                        {res.name || res.id}
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] text-[#8A8A8A] font-geist-mono">{res.id}</span>
                        {res.source === 'REAL' ? (
                          <span className="text-[9px] font-geist-mono px-1.5 py-0.2 rounded bg-[#4ADE80]/10 text-[#4ADE80] border border-[#4ADE80]/30">
                            REAL
                          </span>
                        ) : res.source === 'SIMULATED' ? (
                          <span className="text-[9px] font-geist-mono px-1.5 py-0.2 rounded bg-[#FBBF24]/10 text-[#FBBF24] border border-[#FBBF24]/30">
                            SIMULATED
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[#A3A3A3]">{res.type}</td>
                    <td className="py-3 px-3 text-[#FAFAFA] tabular-nums">{res.capacity} pax</td>
                    <td className="py-3 px-3 text-[#FAFAFA] tabular-nums">{res.speedKmH} km/h</td>
                    <td className="py-3 px-3">{getStatusBadge(res.status)}</td>
                    <td className="py-3 pl-3 text-right font-geist">
                      {simulated ? (
                        <span
                          className="text-[10px] font-geist-mono text-[#8A8A8A] px-2 py-1 rounded bg-[#1C1C1C] border border-[#262626]"
                          title="Simulated resource — status cannot be updated in database"
                        >
                          Read-only (Simulated)
                        </span>
                      ) : canManageStatus ? (
                        <button
                          className="px-2.5 py-1 rounded-md bg-[#1C1C1C] border border-[#333333] hover:bg-[#232323] font-medium text-[11px] text-[#FAFAFA] transition-colors"
                          onClick={() => handleOpenDialog(res)}
                          type="button"
                        >
                          Update
                        </button>
                      ) : (
                        <span className="text-[10px] text-[#8A8A8A] font-geist-mono">
                          Read-only
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Resource Status Mutation Modal */}
      {selectedResource && (
        <div
          aria-labelledby="status-dialog-title"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 backdrop-blur-xs"
          role="dialog"
        >
          <div className="bg-[#141414] border border-[#262626] rounded-xl w-full max-w-md p-6 shadow-2xl space-y-4 text-[#FAFAFA]">
            <div className="flex items-center justify-between border-b border-[#262626] pb-3">
              <h4 className="font-semibold text-sm text-[#FAFAFA]" id="status-dialog-title">
                Modify Resource Status
              </h4>
              <button
                aria-label="Close modal"
                className="p-1.5 rounded-md text-[#8A8A8A] hover:text-[#FAFAFA] hover:bg-[#1C1C1C]"
                onClick={() => setSelectedResource(null)}
                type="button"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#A3A3A3] leading-relaxed">
              Update availability state for{' '}
              <strong className="text-[#FAFAFA]">
                {selectedResource.name} ({selectedResource.id})
              </strong>
              . Status changes automatically record an operational event and scope evaluation.
            </p>

            <form className="space-y-4" onSubmit={handleStatusUpdate}>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#A3A3A3]" htmlFor="statusSelect">
                  New Operational Status
                </label>
                <select
                  className="w-full h-9 px-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs font-medium text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40"
                  id="statusSelect"
                  onChange={(e) => setTargetStatus(e.target.value as ResourceStatus)}
                  value={targetStatus}
                >
                  <option value="AVAILABLE">AVAILABLE (Ready for immediate dispatch)</option>
                  <option value="MAINTENANCE">MAINTENANCE (Fueling / mechanical repairs)</option>
                  <option value="OFFLINE">OFFLINE (Withdrawn from sector service)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#A3A3A3]" htmlFor="reasonInput">
                  Operational Reason (Logged in Audit Trail)
                </label>
                <input
                  className="w-full h-9 px-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40 placeholder:text-[#8A8A8A]"
                  id="reasonInput"
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Engine impeller obstruction cleared"
                  type="text"
                  value={reason}
                />
              </div>

              {mutationError && (
                <div className="p-3 bg-[#F87171]/10 border border-[#F87171]/30 rounded-lg text-xs text-[#F87171]">
                  {mutationError}
                </div>
              )}

              {mutationSuccess && (
                <div className="p-3 bg-[#4ADE80]/10 border border-[#4ADE80]/30 rounded-lg text-xs text-[#4ADE80]">
                  {mutationSuccess}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#262626]">
                <button
                  className="px-3.5 py-2 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs font-medium text-[#A3A3A3] hover:text-[#FAFAFA] transition-colors"
                  onClick={() => setSelectedResource(null)}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="px-4 py-2 rounded-lg bg-[#FAFAFA] text-[#0A0A0A] text-xs font-semibold hover:bg-[#E5E5E5] transition-colors disabled:opacity-40 flex items-center gap-1.5"
                  disabled={isSubmitting || targetStatus === selectedResource.status}
                  type="submit"
                >
                  {isSubmitting ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-[#0A0A0A]/30 border-t-[#0A0A0A] rounded-full animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Confirm Status Change</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
