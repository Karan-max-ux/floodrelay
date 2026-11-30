'use client';

import React from 'react';
import type {
  ListOperationalEventsFilter,
  OperationalEventType,
  EventEntityType,
  EventProcessingStatus,
} from '@/lib/api/types';
import { IconClose } from './OperatorIcons';

export interface EventFiltersProps {
  filters: ListOperationalEventsFilter;
  onChange: (updated: ListOperationalEventsFilter) => void;
  onReset: () => void;
  className?: string;
}

const EVENT_TYPE_OPTIONS: { label: string; value: OperationalEventType }[] = [
  { label: 'Request Created', value: 'REQUEST_CREATED' },
  { label: 'Request Flagged Duplicate', value: 'REQUEST_FLAGGED_DUPLICATE' },
  { label: 'Request Cancelled', value: 'REQUEST_CANCELLED' },
  { label: 'Resource Offline', value: 'RESOURCE_OFFLINE' },
  { label: 'Resource Available', value: 'RESOURCE_AVAILABLE' },
  { label: 'Road Blocked', value: 'ROAD_BLOCKED' },
  { label: 'Road Reopened', value: 'ROAD_REOPENED' },
];

const ENTITY_TYPE_OPTIONS: { label: string; value: EventEntityType }[] = [
  { label: 'Request', value: 'REQUEST' },
  { label: 'Resource', value: 'RESOURCE' },
  { label: 'Road Zone', value: 'ROAD_ZONE' },
  { label: 'Assignment', value: 'ASSIGNMENT' },
];

const STATUS_OPTIONS: { label: string; value: EventProcessingStatus }[] = [
  { label: 'Recorded', value: 'RECORDED' },
  { label: 'Scope Identified', value: 'SCOPE_IDENTIFIED' },
  { label: 'Awaiting Repair', value: 'AWAITING_REPAIR' },
  { label: 'Failed', value: 'FAILED' },
];

export function EventFilters({ filters, onChange, onReset, className = '' }: EventFiltersProps) {
  const hasActiveFilters = Boolean(
    filters.type || filters.entityType || filters.status || filters.entityId,
  );

  return (
    <div
      className={`p-3.5 bg-[#141414] border border-[#262626] rounded-xl flex flex-wrap items-end gap-3 text-xs text-[#FAFAFA] ${className}`}
      data-testid="event-filters"
    >
      <div className="flex flex-col gap-1 min-w-[160px]">
        <label
          className="text-[10px] font-geist-mono uppercase text-[#8A8A8A]"
          htmlFor="filterEventType"
        >
          Event Type
        </label>
        <select
          className="h-9 px-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626] text-[#FAFAFA] text-xs font-medium focus:outline-none focus:border-[#FAFAFA]/40"
          id="filterEventType"
          onChange={(e) =>
            onChange({
              ...filters,
              type: (e.target.value as OperationalEventType) || undefined,
              offset: 0,
            })
          }
          value={filters.type || ''}
        >
          <option value="">All Event Types</option>
          {EVENT_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1 min-w-[140px]">
        <label
          className="text-[10px] font-geist-mono uppercase text-[#8A8A8A]"
          htmlFor="filterEntityType"
        >
          Entity Type
        </label>
        <select
          className="h-9 px-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626] text-[#FAFAFA] text-xs font-medium focus:outline-none focus:border-[#FAFAFA]/40"
          id="filterEntityType"
          onChange={(e) =>
            onChange({
              ...filters,
              entityType: (e.target.value as EventEntityType) || undefined,
              offset: 0,
            })
          }
          value={filters.entityType || ''}
        >
          <option value="">All Entities</option>
          {ENTITY_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1 min-w-[140px]">
        <label
          className="text-[10px] font-geist-mono uppercase text-[#8A8A8A]"
          htmlFor="filterStatus"
        >
          Status
        </label>
        <select
          className="h-9 px-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626] text-[#FAFAFA] text-xs font-medium focus:outline-none focus:border-[#FAFAFA]/40"
          id="filterStatus"
          onChange={(e) =>
            onChange({
              ...filters,
              status: (e.target.value as EventProcessingStatus) || undefined,
              offset: 0,
            })
          }
          value={filters.status || ''}
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1 min-w-[160px] flex-1">
        <label
          className="text-[10px] font-geist-mono uppercase text-[#8A8A8A]"
          htmlFor="filterEntityId"
        >
          Target Entity ID
        </label>
        <input
          className="h-9 px-2.5 rounded-lg bg-[#1C1C1C] border border-[#262626] text-[#FAFAFA] font-geist-mono placeholder:text-[#8A8A8A] text-xs focus:outline-none focus:border-[#FAFAFA]/40"
          id="filterEntityId"
          onChange={(e) =>
            onChange({
              ...filters,
              entityId: e.target.value.trim() || undefined,
              offset: 0,
            })
          }
          placeholder="e.g. req-123 or res-alpha"
          type="text"
          value={filters.entityId || ''}
        />
      </div>

      {hasActiveFilters && (
        <button
          className="h-9 px-3 rounded-lg border border-[#333333] bg-[#1C1C1C] text-[#A3A3A3] hover:text-[#FAFAFA] hover:bg-[#232323] font-medium text-xs transition-colors flex items-center gap-1"
          onClick={onReset}
          type="button"
        >
          <IconClose className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      )}
    </div>
  );
}
