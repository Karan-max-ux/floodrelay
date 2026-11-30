'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { formatRegionDate, formatRegionTime } from '@/lib/region';
import { apiClient } from '@/lib/api/client';
import type { AuditEventRecord, ListAuditEventsFilter } from '@/lib/api/types';
import { useOperatorAuth } from '@/lib/auth/OperatorAuthContext';
import {
  IconAudit,
  IconCheck,
  IconClose,
  IconInfo,
  IconLock,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconUser,
} from '@/components/operator/OperatorIcons';

export default function AuditHistoryPage() {
  const { operator } = useOperatorAuth();
  const isOperatorRole = operator?.role === 'OPERATOR';

  const [auditEvents, setAuditEvents] = useState<AuditEventRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAudit, setSelectedAudit] = useState<AuditEventRecord | null>(null);

  const [entityTypeFilter, setEntityTypeFilter] = useState<string>('');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('');
  const [actorFilter, setActorFilter] = useState<string>('');
  const [entityIdSearch, setEntityIdSearch] = useState<string>('');

  const fetchAudit = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const filter: ListAuditEventsFilter = {
        limit: 100,
        offset: 0,
      };
      if (entityTypeFilter) filter.entityType = entityTypeFilter;
      if (eventTypeFilter.trim()) filter.eventType = eventTypeFilter.trim();
      if (actorFilter.trim()) filter.actor = actorFilter.trim();
      if (entityIdSearch.trim()) filter.entityId = entityIdSearch.trim();

      const data = await apiClient.listAuditEvents(filter);
      setAuditEvents(data || []);
    } catch (err) {
      setError((err as Error).message || 'Failed to load audit log history.');
    } finally {
      setIsLoading(false);
    }
  }, [entityTypeFilter, eventTypeFilter, actorFilter, entityIdSearch]);

  useEffect(() => {
    fetchAudit();
  }, [fetchAudit]);

  const resetFilters = () => {
    setEntityTypeFilter('');
    setEventTypeFilter('');
    setActorFilter('');
    setEntityIdSearch('');
  };

  const hasActiveFilters = Boolean(
    entityTypeFilter || eventTypeFilter || actorFilter || entityIdSearch,
  );

  const getEventBadge = (eventType?: string) => {
    const type = (eventType || '').toUpperCase();
    if (type.includes('COMMITTED') || type.includes('CREATED') || type.includes('VERIFIED')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-geist-mono font-semibold bg-[#4ADE80]/10 text-[#4ADE80] border border-[#4ADE80]/30">
          <IconPlus className="w-3 h-3" />
          {eventType}
        </span>
      );
    }
    if (type.includes('OFFLINE') || type.includes('BLOCKED') || type.includes('CANCELLED')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-geist-mono font-semibold bg-[#F87171]/10 text-[#F87171] border border-[#F87171]/30">
          <IconInfo className="w-3 h-3" />
          {eventType}
        </span>
      );
    }
    if (type.includes('REPAIR') || type.includes('STATUS') || type.includes('MODIFIED')) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-geist-mono font-semibold bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/30">
          <IconCheck className="w-3 h-3" />
          {eventType}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-geist-mono font-medium bg-[#1C1C1C] text-[#A3A3A3] border border-[#333333]">
        <IconInfo className="w-3 h-3" />
        {eventType}
      </span>
    );
  };

  return (
    <div className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA] flex items-center gap-2 tracking-tight">
            <IconAudit className="w-4 h-4 text-[#2DD4BF]" />
            <span>Operational Audit History</span>
          </h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">
            Immutable chronological log of dispatch mutations, resource allocations, and system
            lifecycle events.
          </p>
        </div>

        <button
          onClick={fetchAudit}
          disabled={isLoading}
          className="h-8 px-3 rounded-md bg-[#1C1C1C] border border-[#262626] hover:bg-[#232323] text-xs font-medium text-[#FAFAFA] flex items-center gap-1.5 transition-colors self-start sm:self-auto"
          type="button"
        >
          <IconRefresh
            className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#2DD4BF]' : ''}`}
          />
          <span>Refresh Audit Log</span>
        </button>
      </div>

      {/* Role-Based Redaction Notice (OPERATOR only) */}
      {isOperatorRole && (
        <div className="bg-[#FBBF24]/10 border border-[#FBBF24]/30 rounded-xl p-3.5 text-xs flex items-start gap-3">
          <IconLock className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-[#FBBF24]">
              Security Policy Notice: Operator Role Redaction Active
            </div>
            <p className="text-[#A3A3A3] leading-relaxed">
              As an operator with standard credentials, sensitive network metadata (
              <code className="bg-[#1C1C1C] text-[#FAFAFA] px-1 py-0.5 rounded font-geist-mono border border-[#262626]">
                clientIp
              </code>
              ,{' '}
              <code className="bg-[#1C1C1C] text-[#FAFAFA] px-1 py-0.5 rounded font-geist-mono border border-[#262626]">
                idempotencyRequestHash
              </code>
              , and{' '}
              <code className="bg-[#1C1C1C] text-[#FAFAFA] px-1 py-0.5 rounded font-geist-mono border border-[#262626]">
                idempotencyKey
              </code>
              ) is automatically redacted from the audit stream. Unmasked security logs are
              accessible exclusively to Dispatchers and System Administrators.
            </p>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-xl bg-[#F87171]/10 border border-[#F87171]/30 text-[#F87171] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <IconInfo className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={fetchAudit}
            className="px-3 py-1 rounded bg-[#F87171] text-[#0A0A0A] font-semibold"
            type="button"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filter Workspace */}
      <div className="bg-[#141414] rounded-xl border border-[#262626] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-geist-mono font-semibold text-[#A3A3A3] uppercase tracking-wider">
            Filter Audit Records
          </span>
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="text-xs font-medium text-[#2DD4BF] hover:underline flex items-center gap-1"
              type="button"
            >
              <IconClose className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="text-[10px] font-geist-mono uppercase text-[#8A8A8A] block mb-1">
              Entity Type
            </label>
            <select
              value={entityTypeFilter}
              onChange={(e) => setEntityTypeFilter(e.target.value)}
              className="w-full h-9 bg-[#1C1C1C] border border-[#262626] rounded-lg px-2.5 text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40"
            >
              <option value="">All Entity Types</option>
              <option value="REQUEST">REQUEST</option>
              <option value="RESOURCE">RESOURCE</option>
              <option value="ROAD_ZONE">ROAD_ZONE</option>
              <option value="ASSIGNMENT">ASSIGNMENT</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-geist-mono uppercase text-[#8A8A8A] block mb-1">
              Event Type (Partial Match)
            </label>
            <input
              type="text"
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
              placeholder="e.g. COMMITTED, BLOCKED"
              className="w-full h-9 bg-[#1C1C1C] border border-[#262626] rounded-lg px-2.5 text-xs font-geist-mono text-[#FAFAFA] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#FAFAFA]/40"
            />
          </div>

          <div>
            <label className="text-[10px] font-geist-mono uppercase text-[#8A8A8A] block mb-1">
              Actor / Operator ID
            </label>
            <input
              type="text"
              value={actorFilter}
              onChange={(e) => setActorFilter(e.target.value)}
              placeholder="e.g. operator1, SYSTEM"
              className="w-full h-9 bg-[#1C1C1C] border border-[#262626] rounded-lg px-2.5 text-xs font-geist-mono text-[#FAFAFA] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#FAFAFA]/40"
            />
          </div>

          <div>
            <label className="text-[10px] font-geist-mono uppercase text-[#8A8A8A] block mb-1">
              Entity Target ID
            </label>
            <input
              type="text"
              value={entityIdSearch}
              onChange={(e) => setEntityIdSearch(e.target.value)}
              placeholder="e.g. req-101, res-boat-1"
              className="w-full h-9 bg-[#1C1C1C] border border-[#262626] rounded-lg px-2.5 text-xs font-geist-mono text-[#FAFAFA] placeholder:text-[#8A8A8A] focus:outline-none focus:border-[#FAFAFA]/40"
            />
          </div>
        </div>
      </div>

      {/* Audit Table */}
      <div className="bg-[#141414] rounded-xl border border-[#262626] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#1C1C1C] border-b border-[#262626] text-[#8A8A8A] text-[11px] font-geist-mono uppercase tracking-wider">
                <th className="py-3 px-4 font-medium">Timestamp</th>
                <th className="py-3 px-4 font-medium">Action / Event</th>
                <th className="py-3 px-4 font-medium">Entity</th>
                <th className="py-3 px-4 font-medium">Actor</th>
                <th className="py-3 px-4 font-medium">Payload Summary</th>
                <th className="py-3 px-4 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262626] font-geist-mono">
              {isLoading && auditEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#8A8A8A]">
                    Loading audit log...
                  </td>
                </tr>
              ) : auditEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#8A8A8A] font-geist">
                    <IconSearch className="w-7 h-7 mx-auto mb-2 text-[#8A8A8A]" />
                    <div className="font-semibold text-sm text-[#FAFAFA]">
                      No Audit Events Found
                    </div>
                    <p className="text-xs text-[#8A8A8A] max-w-sm mx-auto mt-1">
                      {hasActiveFilters
                        ? 'No records match the current filter query. Try clearing filters.'
                        : 'No audit records have been logged in the system database yet.'}
                    </p>
                  </td>
                </tr>
              ) : (
                auditEvents.map((evt, idx) => {
                  const entityType = evt.entityType ?? evt.entity_type ?? 'N/A';
                  const entityId = evt.entityId ?? evt.entity_id ?? 'N/A';
                  const eventType = evt.eventType ?? evt.event_type ?? 'UNKNOWN';
                  const timestampStr = evt.timestamp ?? evt.createdAt ?? evt.created_at;
                  const date = timestampStr ? new Date(timestampStr) : new Date();

                  return (
                    <tr key={evt.id || idx} className="hover:bg-[#1C1C1C]/70 transition-colors">
                      <td className="py-3 px-4 text-[#8A8A8A] whitespace-nowrap text-[11px] tabular-nums">
                        <div>{formatRegionDate(date)}</div>
                        <div className="text-[#FAFAFA] font-medium">{formatRegionTime(date)}</div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">{getEventBadge(eventType)}</td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="text-[10px] text-[#8A8A8A] block uppercase">
                          {entityType}
                        </span>
                        <span className="font-semibold text-[#FAFAFA]">{entityId}</span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium bg-[#1C1C1C] text-[#FAFAFA] border border-[#262626]">
                          <IconUser className="w-3 h-3 text-[#8A8A8A]" />
                          {evt.actor}
                        </span>
                      </td>

                      <td className="py-3 px-4 max-w-xs truncate text-[11px] text-[#A3A3A3]">
                        {evt.payload ? JSON.stringify(evt.payload) : '—'}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => setSelectedAudit(evt)}
                          className="px-2.5 py-1 rounded-md bg-[#1C1C1C] hover:bg-[#FAFAFA] text-[#FAFAFA] hover:text-[#0A0A0A] font-medium text-xs border border-[#333333] transition-colors inline-flex items-center gap-1 font-geist"
                          type="button"
                        >
                          <span>Details</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      {selectedAudit && (
        <div
          aria-labelledby="audit-detail-title"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 backdrop-blur-xs"
          role="dialog"
        >
          <div className="bg-[#141414] border border-[#262626] rounded-xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto text-[#FAFAFA]">
            <div className="flex items-start justify-between border-b border-[#262626] pb-3">
              <div>
                <span className="text-[10px] font-geist-mono uppercase tracking-wider text-[#2DD4BF]">
                  Audit Event Details
                </span>
                <h3
                  className="text-base font-semibold text-[#FAFAFA] mt-0.5"
                  id="audit-detail-title"
                >
                  {selectedAudit.eventType ?? selectedAudit.event_type}
                </h3>
                <p className="text-xs font-geist-mono text-[#8A8A8A] mt-0.5">
                  ID: {selectedAudit.id || 'N/A'} · Actor: {selectedAudit.actor}
                </p>
              </div>
              <button
                aria-label="Close modal"
                onClick={() => setSelectedAudit(null)}
                className="p-1.5 rounded-md text-[#8A8A8A] hover:text-[#FAFAFA] hover:bg-[#1C1C1C] transition-colors"
                type="button"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 bg-[#1C1C1C] border border-[#262626] rounded-xl font-geist-mono text-xs">
              <div>
                <span className="text-[10px] text-[#8A8A8A] uppercase block">Entity Type</span>
                <span className="font-semibold text-[#FAFAFA]">
                  {selectedAudit.entityType ?? selectedAudit.entity_type}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#8A8A8A] uppercase block">Entity ID</span>
                <span className="font-semibold text-[#FAFAFA] truncate block">
                  {selectedAudit.entityId ?? selectedAudit.entity_id}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#8A8A8A] uppercase block">Actor</span>
                <span className="font-semibold text-[#FAFAFA]">{selectedAudit.actor}</span>
              </div>
              <div>
                <span className="text-[10px] text-[#8A8A8A] uppercase block">Timestamp</span>
                <span className="font-semibold text-[#FAFAFA] truncate block tabular-nums">
                  {formatRegionTime(
                    selectedAudit.timestamp ??
                      selectedAudit.createdAt ??
                      selectedAudit.created_at ??
                      Date.now(),
                  )}
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-[#A3A3A3] uppercase font-geist-mono">
                  Recorded Event Payload
                </span>
                {isOperatorRole && (
                  <span className="text-[10px] font-geist-mono text-[#FBBF24] bg-[#FBBF24]/10 px-2 py-0.5 rounded border border-[#FBBF24]/30">
                    SENSITIVE FIELDS REDACTED
                  </span>
                )}
              </div>
              <pre className="p-3 bg-[#0A0A0A] border border-[#262626] rounded-xl text-[11px] font-geist-mono text-[#FAFAFA] overflow-x-auto max-h-60">
                {JSON.stringify(selectedAudit.payload, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end pt-3 border-t border-[#262626]">
              <button
                onClick={() => setSelectedAudit(null)}
                className="px-4 py-2 rounded-lg bg-[#FAFAFA] text-[#0A0A0A] text-xs font-semibold hover:bg-[#E5E5E5] transition-colors"
                type="button"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
