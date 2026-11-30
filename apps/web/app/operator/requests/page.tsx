'use client';

import React, { useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { RescueRequest, UrgencyLevel } from '@floodrelay/shared';
import { apiClient } from '@/lib/api/client';
import { formatRegionDateTime } from '@/lib/region';
import StatusBadge from '@/components/ui/StatusBadge';
import UrgencyBadge from '@/components/ui/UrgencyBadge';
import {
  IconSearch,
  IconClose,
  IconRefresh,
  IconCopy,
  IconCheck,
  IconMedical,
  IconInfo,
  IconAssignments,
  IconLiveMap,
  IconExternalLink,
} from '@/components/operator/OperatorIcons';

function RequestsContent() {
  const searchParams = useSearchParams();
  const initialUrgency = (searchParams.get('urgency')?.toUpperCase() || 'ALL') as
    UrgencyLevel | 'ALL';
  const inspectIdParam = searchParams.get('inspect');

  const [requests, setRequests] = useState<RescueRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyLevel | 'ALL'>(
    ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(initialUrgency) ? initialUrgency : 'ALL',
  );
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'PENDING' | 'ASSIGNED' | 'IN_TRANSIT' | 'RESCUED' | 'CANCELLED'
  >('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'REPORTED' | 'SIMULATED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(inspectIdParam);
  const [copiedCoordsId, setCopiedCoordsId] = useState<string | null>(null);

  const loadRequests = useCallback(
    async (isInitial = false) => {
      try {
        if (isInitial) setIsLoading(true);
        else setIsRefreshing(true);
        setError(null);

        const data = await apiClient.listRequests();
        setRequests(data || []);

        if (inspectIdParam && data?.some((r) => r.id === inspectIdParam)) {
          setSelectedRequestId(inspectIdParam);
        } else if (!selectedRequestId && data && data.length > 0) {
          setSelectedRequestId(data[0].id);
        }
      } catch (err) {
        setError((err as Error).message || 'Failed to retrieve rescue requests');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [inspectIdParam, selectedRequestId],
  );

  useEffect(() => {
    loadRequests(true);
  }, [loadRequests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      const currentStatus = req.status || 'PENDING';
      if (urgencyFilter !== 'ALL' && req.urgency !== urgencyFilter) return false;
      if (statusFilter !== 'ALL' && currentStatus !== statusFilter) return false;
      if (sourceFilter !== 'ALL' && (req.source || 'REPORTED') !== sourceFilter) return false;

      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesId = req.id.toLowerCase().includes(q);
        const matchesNotes = (req.notes || '').toLowerCase().includes(q);
        const matchesCoords = `${req.lat},${req.lng}`.includes(q);
        if (!matchesId && !matchesNotes && !matchesCoords) return false;
      }
      return true;
    });
  }, [requests, urgencyFilter, statusFilter, sourceFilter, searchQuery]);

  const selectedRequest = useMemo(() => {
    return (
      filteredRequests.find((r) => r.id === selectedRequestId) ||
      requests.find((r) => r.id === selectedRequestId) ||
      filteredRequests[0] ||
      null
    );
  }, [filteredRequests, requests, selectedRequestId]);

  const handleCopyCoordinates = async (req: RescueRequest) => {
    const coordStr = `${req.lat.toFixed(6)}, ${req.lng.toFixed(6)}`;
    try {
      await navigator.clipboard?.writeText(coordStr);
      setCopiedCoordsId(req.id);
      setTimeout(() => setCopiedCoordsId(null), 1800);
    } catch {
      setCopiedCoordsId(null);
    }
  };

  return (
    <div className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA] tracking-tight">
            Rescue Requests Queue
          </h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">
            Triage live Delhi NCR citizen distress calls, check duplicate flags, and route eligible
            incidents to assignment planning.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="px-3 h-8 rounded-md bg-[#141414] border border-[#262626] text-xs font-geist-mono text-[#A3A3A3] flex items-center tabular-nums">
            {filteredRequests.length} Matching · {requests.length} Total
          </div>
          <button
            className="h-8 px-3 rounded-md bg-[#1C1C1C] border border-[#262626] hover:bg-[#232323] hover:border-[#333333] text-xs font-medium text-[#FAFAFA] transition-colors flex items-center gap-1.5"
            disabled={isRefreshing}
            onClick={() => loadRequests(false)}
            type="button"
          >
            <IconRefresh
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#2DD4BF]' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="p-3.5 rounded-xl bg-[#F87171]/10 border border-[#F87171]/30 text-[#F87171] flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <IconInfo className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => loadRequests(false)}
            className="px-3 py-1 rounded-md bg-[#F87171] text-[#0A0A0A] font-semibold transition-colors"
            type="button"
          >
            Retry
          </button>
        </div>
      )}

      {/* FILTER & SEARCH TOOLBAR */}
      <div className="bg-[#141414] border border-[#262626] rounded-xl p-3.5 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        {/* Search Bar */}
        <div className="relative flex-1 max-w-md">
          <IconSearch className="w-4 h-4 absolute left-3 top-2.5 text-[#8A8A8A]" />
          <input
            className="w-full h-9 pl-9 pr-8 bg-[#1C1C1C] border border-[#262626] rounded-lg text-xs text-[#FAFAFA] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#FAFAFA]/40"
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Request ID, GPS coords, or notes..."
            type="text"
            value={searchQuery}
          />
          {searchQuery && (
            <button
              aria-label="Clear search"
              className="absolute right-2.5 top-2.5 text-[#8A8A8A] hover:text-[#FAFAFA]"
              onClick={() => setSearchQuery('')}
              type="button"
            >
              <IconClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Segmented Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Urgency Filter */}
          <div className="flex items-center gap-1 bg-[#1C1C1C] p-1 rounded-lg border border-[#262626] text-[11px] overflow-x-auto max-w-full">
            <span className="px-2 text-[#8A8A8A] font-geist-mono uppercase">Urgency</span>
            {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((lvl) => (
              <button
                key={lvl}
                className={`px-2 py-1 rounded text-[11px] font-geist-mono font-medium transition-colors ${
                  urgencyFilter === lvl
                    ? 'bg-[#FAFAFA] text-[#0A0A0A]'
                    : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
                }`}
                onClick={() => setUrgencyFilter(lvl)}
                type="button"
              >
                {lvl}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-[#1C1C1C] p-1 rounded-lg border border-[#262626] text-[11px] overflow-x-auto max-w-full">
            <span className="px-2 text-[#8A8A8A] font-geist-mono uppercase">Status</span>
            {(['ALL', 'PENDING', 'ASSIGNED', 'IN_TRANSIT', 'RESCUED', 'CANCELLED'] as const).map(
              (st) => (
                <button
                  key={st}
                  className={`px-2 py-1 rounded text-[11px] font-geist-mono font-medium transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-[#FAFAFA] text-[#0A0A0A]'
                      : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
                  }`}
                  onClick={() => setStatusFilter(st)}
                  type="button"
                >
                  {st}
                </button>
              ),
            )}
          </div>

          {/* Provenance Filter */}
          <div className="flex items-center gap-1 bg-[#1C1C1C] p-1 rounded-lg border border-[#262626] text-[11px]">
            <span className="px-2 text-[#8A8A8A] font-geist-mono uppercase">Source</span>
            {(['ALL', 'REPORTED', 'SIMULATED'] as const).map((src) => (
              <button
                key={src}
                className={`px-2 py-1 rounded text-[11px] font-geist-mono font-medium transition-colors ${
                  sourceFilter === src
                    ? 'bg-[#FAFAFA] text-[#0A0A0A]'
                    : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
                }`}
                onClick={() => setSourceFilter(src)}
                type="button"
              >
                {src}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TWO-COLUMN WORKSPACE: Request Table (8 cols) & Inspector (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Requests Table */}
        <section className="lg:col-span-8 bg-[#141414] border border-[#262626] rounded-xl overflow-hidden">
          {isLoading && requests.length === 0 ? (
            <div className="p-6 space-y-2.5">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-11 rounded-md bg-[#1C1C1C] animate-pulse" />
              ))}
            </div>
          ) : requests.length === 0 ? (
            <div className="p-12 text-center text-[#8A8A8A] space-y-3">
              <IconCheck className="w-8 h-8 text-[#4ADE80] mx-auto" />
              <p className="text-sm font-medium text-[#FAFAFA]">No rescue requests in database</p>
              <p className="text-xs max-w-md mx-auto">
                Emergency rescue requests submitted by citizens via the public portal appear here in
                real time.
              </p>
              <div className="pt-2">
                <Link
                  href="/citizen/request"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1C1C1C] border border-[#333333] hover:bg-[#232323] text-[#FAFAFA] text-xs font-medium transition-colors"
                >
                  <span>Open Citizen Intake Portal</span>
                  <IconExternalLink className="w-3.5 h-3.5 text-[#8A8A8A]" />
                </Link>
              </div>
            </div>
          ) : filteredRequests.length === 0 ? (
            <div className="p-12 text-center text-[#8A8A8A] space-y-3">
              <IconSearch className="w-7 h-7 text-[#8A8A8A] mx-auto" />
              <p className="text-sm font-medium text-[#FAFAFA]">
                No distress requests match your filter
              </p>
              <p className="text-xs max-w-sm mx-auto">
                Try clearing search terms or selecting &quot;ALL&quot; across urgency, status, and
                source filters.
              </p>
              <button
                className="px-3.5 py-1.5 rounded-md bg-[#1C1C1C] border border-[#333333] text-xs font-medium text-[#FAFAFA] hover:bg-[#232323] transition-colors"
                onClick={() => {
                  setSearchQuery('');
                  setUrgencyFilter('ALL');
                  setStatusFilter('ALL');
                  setSourceFilter('ALL');
                }}
                type="button"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#1C1C1C] border-b border-[#262626] text-[#8A8A8A] font-geist-mono text-[11px] uppercase tracking-wider">
                    <th className="py-3 px-4 font-medium">Request ID</th>
                    <th className="py-3 px-4 font-medium">Urgency</th>
                    <th className="py-3 px-4 font-medium">Pax</th>
                    <th className="py-3 px-4 font-medium">Coordinates</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Report Notes</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262626]">
                  {filteredRequests.map((req) => {
                    const isSelected = selectedRequest?.id === req.id;
                    return (
                      <tr
                        key={req.id}
                        className={`transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#232323] border-l-2 border-l-[#FAFAFA]'
                            : 'hover:bg-[#1C1C1C]/70'
                        }`}
                        onClick={() => setSelectedRequestId(req.id)}
                      >
                        <td className="py-3 px-4 font-geist-mono font-medium text-[#FAFAFA] whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{req.id}</span>
                            {req.isFlaggedDuplicate && (
                              <span
                                className="px-1.5 py-0.2 rounded text-[10px] bg-[#FBBF24]/15 text-[#FBBF24] border border-[#FBBF24]/30"
                                title={`Duplicate report of ${req.duplicateOfId || 'existing ticket'}`}
                              >
                                DUP
                              </span>
                            )}
                            {req.source === 'SIMULATED' && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] bg-[#FBBF24]/10 text-[#FBBF24] border border-[#FBBF24]/25">
                                SIM
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <UrgencyBadge urgency={req.urgency} />
                        </td>
                        <td className="py-3 px-4 font-geist-mono font-semibold text-[#FAFAFA] tabular-nums">
                          {req.peopleCount}
                        </td>
                        <td className="py-3 px-4 font-geist-mono text-[11px] text-[#A3A3A3] tabular-nums whitespace-nowrap">
                          {req.lat.toFixed(4)}, {req.lng.toFixed(4)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <StatusBadge status={req.status || 'PENDING'} />
                        </td>
                        <td className="py-3 px-4 max-w-xs truncate text-[#A3A3A3]">
                          {req.notes || 'No caller notes'}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            className="px-2.5 py-1 rounded-md bg-[#1C1C1C] border border-[#333333] hover:bg-[#FAFAFA] hover:text-[#0A0A0A] text-[#FAFAFA] font-medium text-[11px] transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedRequestId(req.id);
                            }}
                            type="button"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Column: Selected Request Inspector */}
        <section className="lg:col-span-4 bg-[#141414] border border-[#262626] rounded-xl p-5 lg:sticky lg:top-20">
          {selectedRequest ? (
            (() => {
              const isPending = !selectedRequest.status || selectedRequest.status === 'PENDING';
              const isDuplicate = Boolean(selectedRequest.isFlaggedDuplicate);
              const isEligible = isPending && !isDuplicate;

              let ineligibilityReason = '';
              const statusStr = (selectedRequest.status as string) || 'PENDING';
              if (statusStr === 'ASSIGNED' || selectedRequest.status === 'IN_TRANSIT') {
                ineligibilityReason =
                  'Request is already in transit or assigned to an active route plan.';
              } else if (selectedRequest.status === 'RESCUED') {
                ineligibilityReason = 'Request has already been served and rescued.';
              } else if (selectedRequest.status === 'CANCELLED') {
                ineligibilityReason = 'Request was cancelled.';
              } else if (isDuplicate) {
                ineligibilityReason =
                  'Flagged as potential duplicate. Review duplicate ticket before planning.';
              }

              return (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#262626]">
                    <div className="min-w-0">
                      <span className="font-geist-mono text-[10px] uppercase tracking-wider text-[#2DD4BF] block">
                        INSPECTOR PANEL
                      </span>
                      <h3 className="font-geist-mono text-sm font-semibold text-[#FAFAFA] truncate mt-0.5">
                        {selectedRequest.id}
                      </h3>
                    </div>
                    <UrgencyBadge urgency={selectedRequest.urgency} />
                  </div>

                  {/* Status & Passenger Strip */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626]">
                      <span className="text-[10px] font-geist-mono text-[#8A8A8A] uppercase block mb-1">
                        Status
                      </span>
                      <StatusBadge status={selectedRequest.status || 'PENDING'} />
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626]">
                      <span className="text-[10px] font-geist-mono text-[#8A8A8A] uppercase block mb-1">
                        Passengers
                      </span>
                      <span className="font-geist-mono font-semibold text-[#FAFAFA] text-sm tabular-nums">
                        {selectedRequest.peopleCount} People
                      </span>
                    </div>
                  </div>

                  {/* Detailed Spec List */}
                  <div className="space-y-3 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-geist-mono text-[#8A8A8A] block mb-1">
                        WGS84 Coordinates
                      </span>
                      <div className="p-2.5 rounded-lg bg-[#1C1C1C] font-geist-mono text-[#FAFAFA] border border-[#262626] flex items-center justify-between gap-2 tabular-nums">
                        <span>
                          {Math.abs(selectedRequest.lat).toFixed(6)}°{' '}
                          {selectedRequest.lat >= 0 ? 'N' : 'S'},{' '}
                          {Math.abs(selectedRequest.lng).toFixed(6)}°{' '}
                          {selectedRequest.lng >= 0 ? 'E' : 'W'}
                        </span>
                        <button
                          aria-label="Copy WGS84 coordinates"
                          className="p-1 rounded bg-[#232323] border border-[#333333] text-[#A3A3A3] hover:text-[#FAFAFA] transition-colors inline-flex items-center gap-1 text-[10px]"
                          onClick={() => void handleCopyCoordinates(selectedRequest)}
                          type="button"
                        >
                          {copiedCoordsId === selectedRequest.id ? (
                            <>
                              <IconCheck className="w-3 h-3 text-[#4ADE80]" />
                              <span className="text-[#4ADE80]">Copied</span>
                            </>
                          ) : (
                            <>
                              <IconCopy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-geist-mono text-[#8A8A8A] block mb-1">
                        Medical Needs Flag
                      </span>
                      <div
                        className={`p-2.5 rounded-lg border flex items-center gap-2 ${
                          selectedRequest.medicalNeeds
                            ? 'bg-[#F87171]/10 border-[#F87171]/30 text-[#F87171]'
                            : 'bg-[#1C1C1C] border-[#262626] text-[#A3A3A3]'
                        }`}
                      >
                        <IconMedical className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {selectedRequest.medicalNeeds
                            ? 'High-priority medical needs reported'
                            : 'No critical medical assistance reported'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-geist-mono text-[#8A8A8A] block mb-1">
                        Field Notes &amp; Situation
                      </span>
                      <p className="p-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-[#FAFAFA] leading-relaxed">
                        {selectedRequest.notes || 'No specific caller instructions logged.'}
                      </p>
                    </div>

                    {selectedRequest.isFlaggedDuplicate && (
                      <div className="p-3 rounded-lg bg-[#FBBF24]/10 border border-[#FBBF24]/30 text-[#FBBF24]">
                        <div className="flex items-center gap-1.5 font-semibold text-[11px]">
                          <IconInfo className="w-3.5 h-3.5 shrink-0" />
                          <span>Potential Duplicate Detected</span>
                        </div>
                        <p className="text-[11px] mt-1 text-[#FAFAFA]/85">
                          Nearby report #{selectedRequest.duplicateOfId || 'associated ticket'}{' '}
                          shares coordinate proximity and similar head count.
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <span className="text-[10px] uppercase font-geist-mono text-[#8A8A8A] block mb-1">
                          Source
                        </span>
                        <div className="p-2 rounded-lg bg-[#1C1C1C] border border-[#262626] font-geist-mono text-[11px] text-[#FAFAFA]">
                          {selectedRequest.source || 'REPORTED'}
                        </div>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-geist-mono text-[#8A8A8A] block mb-1">
                          Logged Time
                        </span>
                        <div className="p-2 rounded-lg bg-[#1C1C1C] border border-[#262626] font-geist-mono text-[11px] text-[#FAFAFA] truncate tabular-nums">
                          {selectedRequest.createdAt
                            ? formatRegionDateTime(selectedRequest.createdAt)
                            : 'Unknown'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Rescue Assignment Action Controls */}
                  <div className="pt-3 border-t border-[#262626] space-y-2.5">
                    {!isEligible && (
                      <div className="p-2.5 rounded-lg bg-[#FBBF24]/10 border border-[#FBBF24]/30 text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-[#FBBF24] text-[11px]">
                          <IconInfo className="w-3.5 h-3.5 shrink-0" />
                          <span>Planning Not Applicable</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#A3A3A3]">
                          {ineligibilityReason}
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {isEligible ? (
                        <Link
                          href={`/operator/assignments?requestId=${encodeURIComponent(
                            selectedRequest.id,
                          )}&urgency=${encodeURIComponent(
                            selectedRequest.urgency,
                          )}&peopleCount=${selectedRequest.peopleCount}`}
                          className="py-2.5 px-3 rounded-lg bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A] text-xs font-semibold text-center transition-colors flex items-center justify-center gap-1.5"
                          title="Plan solver proposal for this request context"
                        >
                          <IconAssignments className="w-3.5 h-3.5" />
                          <span>Plan Rescue Assignment</span>
                        </Link>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="py-2.5 px-3 rounded-lg bg-[#1C1C1C] text-[#8A8A8A] border border-[#262626] text-xs font-medium cursor-not-allowed flex items-center justify-center gap-1.5"
                          title={ineligibilityReason}
                        >
                          <span>Plan Ineligible</span>
                        </button>
                      )}

                      <Link
                        href={`/operator/map?requestId=${encodeURIComponent(selectedRequest.id)}`}
                        className="py-2.5 px-3 rounded-lg border border-[#333333] bg-[#1C1C1C] hover:bg-[#232323] text-[#FAFAFA] text-xs font-medium text-center transition-colors flex items-center justify-center gap-1.5"
                        title="Locate and focus this request on Live Map"
                      >
                        <IconLiveMap className="w-3.5 h-3.5 text-[#2DD4BF]" />
                        <span>View on Map</span>
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="py-12 text-center text-[#8A8A8A] text-xs font-geist-mono">
              Select a rescue request from the table to inspect full telemetry and dispatch options.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function OperatorRequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-[#8A8A8A] font-geist-mono text-xs">
          Loading Rescue Requests Queue...
        </div>
      }
    >
      <RequestsContent />
    </Suspense>
  );
}
