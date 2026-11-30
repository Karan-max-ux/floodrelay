'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { apiClient } from '@/lib/api/client';
import type { OperationalEvent, ListOperationalEventsFilter } from '@/lib/api/types';
import { useOperatorAuth } from '@/lib/auth/OperatorAuthContext';
import { hasPermission } from '@/lib/auth/permissions';
import { OperationalEventFeed } from '@/components/operator/OperationalEventFeed';
import { EventFilters } from '@/components/operator/EventFilters';
import { RoadBlockageModal } from '@/components/operator/RoadBlockageModal';
import { IconEvents, IconHazard, IconInfo, IconRefresh } from '@/components/operator/OperatorIcons';

export default function OperationalEventsPage() {
  const { operator } = useOperatorAuth();
  const canManageRoadZones = hasPermission(operator, 'MANAGE_BLOCKED_ZONES');

  const [events, setEvents] = useState<OperationalEvent[]>([]);
  const [filters, setFilters] = useState<ListOperationalEventsFilter>({
    limit: 50,
    offset: 0,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isRoadBlockageOpen, setIsRoadBlockageOpen] = useState(false);

  const fetchEvents = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const list = await apiClient.listOperationalEvents(filters);
      setEvents(list || []);
    } catch (err) {
      setError((err as Error).message || 'Failed to fetch operational events');
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  return (
    <div
      className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5"
      data-testid="events-page"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-[#FAFAFA] flex items-center gap-2 tracking-tight">
            <IconEvents className="w-4 h-4 text-[#2DD4BF]" />
            <span>Live Operational Events &amp; Affected Scope</span>
          </h2>
          <p className="text-xs text-[#8A8A8A] mt-0.5">
            Real-time stream of distress filings, fleet availability shifts, road blockages, and
            human-supervised repair evaluation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManageRoadZones && (
            <button
              className="h-8 px-3 rounded-md bg-[#F87171]/15 border border-[#F87171]/40 hover:bg-[#F87171]/25 text-[#F87171] text-xs font-medium flex items-center gap-1.5 transition-colors"
              onClick={() => setIsRoadBlockageOpen(true)}
              type="button"
            >
              <IconHazard className="w-3.5 h-3.5" />
              <span>Register Road Hazard</span>
            </button>
          )}
          <button
            className="h-8 px-3 rounded-md bg-[#1C1C1C] border border-[#262626] hover:bg-[#232323] text-xs font-medium text-[#FAFAFA] flex items-center gap-1.5 transition-colors"
            disabled={isLoading}
            onClick={fetchEvents}
            type="button"
          >
            <IconRefresh
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#2DD4BF]' : ''}`}
            />
            <span>Refresh Feed</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <EventFilters
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters({ limit: 50, offset: 0 })}
      />

      {/* Error State */}
      {error && (
        <div className="p-4 rounded-xl bg-[#F87171]/10 border border-[#F87171]/30 text-[#F87171] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <IconInfo className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            className="px-3 py-1 rounded bg-[#F87171] text-[#0A0A0A] font-semibold"
            onClick={fetchEvents}
            type="button"
          >
            Retry
          </button>
        </div>
      )}

      {/* Events Feed */}
      <OperationalEventFeed events={events} isLoading={isLoading} onRefresh={fetchEvents} />

      <RoadBlockageModal
        isOpen={isRoadBlockageOpen}
        onClose={() => setIsRoadBlockageOpen(false)}
        onZoneCreated={() => void fetchEvents()}
      />
    </div>
  );
}
