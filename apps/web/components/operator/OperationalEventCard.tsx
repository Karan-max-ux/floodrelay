'use client';

import React from 'react';
import { formatRegionDateTime } from '@/lib/region';
import type {
  OperationalEvent,
  OperationalEventType,
  EventProcessingStatus,
} from '@/lib/api/types';
import {
  IconCheck,
  IconChevronRight,
  IconEvents,
  IconHazard,
  IconInfo,
  IconRequests,
  IconUnlock,
} from './OperatorIcons';

export interface OperationalEventCardProps {
  event: OperationalEvent;
  onSelect?: (event: OperationalEvent) => void;
  isSelected?: boolean;
}

export function OperationalEventCard({
  event,
  onSelect,
  isSelected = false,
}: OperationalEventCardProps) {
  const formatTimestamp = (iso: string): string => {
    const formatted = formatRegionDateTime(iso);
    return formatted === 'Unknown' ? iso : formatted;
  };

  const getEventTypeMeta = (
    type: OperationalEventType,
  ): { label: string; icon: React.ReactNode; badgeClass: string } => {
    switch (type) {
      case 'REQUEST_CREATED':
        return {
          label: 'New Request Created',
          icon: <IconRequests className="w-4 h-4" />,
          badgeClass: 'bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/30',
        };
      case 'REQUEST_FLAGGED_DUPLICATE':
        return {
          label: 'Duplicate Flagged',
          icon: <IconInfo className="w-4 h-4" />,
          badgeClass: 'bg-[#FBBF24]/10 text-[#FBBF24] border border-[#FBBF24]/30',
        };
      case 'REQUEST_CANCELLED':
        return {
          label: 'Request Cancelled',
          icon: <IconInfo className="w-4 h-4" />,
          badgeClass: 'bg-[#1C1C1C] text-[#A3A3A3] border border-[#333333]',
        };
      case 'RESOURCE_OFFLINE':
        return {
          label: 'Resource Offline',
          icon: <IconInfo className="w-4 h-4" />,
          badgeClass: 'bg-[#F87171]/10 text-[#F87171] border border-[#F87171]/30',
        };
      case 'RESOURCE_AVAILABLE':
        return {
          label: 'Resource Available',
          icon: <IconCheck className="w-4 h-4" />,
          badgeClass: 'bg-[#4ADE80]/10 text-[#4ADE80] border border-[#4ADE80]/30',
        };
      case 'ROAD_BLOCKED':
        return {
          label: 'Road Hazard Blocked',
          icon: <IconHazard className="w-4 h-4" />,
          badgeClass: 'bg-[#F87171]/10 text-[#F87171] border border-[#F87171]/30',
        };
      case 'ROAD_REOPENED':
        return {
          label: 'Road Hazard Cleared',
          icon: <IconUnlock className="w-4 h-4" />,
          badgeClass: 'bg-[#2DD4BF]/10 text-[#2DD4BF] border border-[#2DD4BF]/30',
        };
      default:
        return {
          label: type,
          icon: <IconEvents className="w-4 h-4" />,
          badgeClass: 'bg-[#1C1C1C] text-[#A3A3A3] border border-[#333333]',
        };
    }
  };

  const getStatusBadge = (status?: EventProcessingStatus) => {
    switch (status) {
      case 'RECORDED':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-geist-mono font-medium bg-[#1C1C1C] text-[#A3A3A3] border border-[#333333]">
            RECORDED
          </span>
        );
      case 'SCOPE_IDENTIFIED':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-geist-mono font-medium bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/30">
            SCOPE IDENTIFIED
          </span>
        );
      case 'AWAITING_REPAIR':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-geist-mono font-medium bg-[#FBBF24]/10 text-[#FBBF24] border border-[#FBBF24]/30">
            AWAITING REPAIR
          </span>
        );
      case 'FAILED':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-geist-mono font-medium bg-[#F87171]/10 text-[#F87171] border border-[#F87171]/30">
            FAILED
          </span>
        );
      default:
        return null;
    }
  };

  const meta = getEventTypeMeta(event.type);

  const renderSummary = () => {
    const payload = event.payload || {};
    if (event.type === 'RESOURCE_OFFLINE' || event.type === 'RESOURCE_AVAILABLE') {
      const prev = payload.previousStatus || 'UNKNOWN';
      const next = payload.newStatus || 'UNKNOWN';
      const reason = payload.reason ? ` (${payload.reason})` : '';
      return `Status changed: ${prev} → ${next}${reason}`;
    }
    if (event.type === 'ROAD_BLOCKED' || event.type === 'ROAD_REOPENED') {
      const name = payload.name || event.entityId;
      const severity = payload.severity ? ` [${payload.severity}]` : '';
      return `${name}${severity}`;
    }
    if (event.type === 'REQUEST_CREATED') {
      const people = payload.peopleCount ? `${payload.peopleCount} passengers` : '';
      const urgency = payload.urgency ? `Priority: ${payload.urgency}` : '';
      return [people, urgency].filter(Boolean).join(' · ') || `Target: ${event.entityId}`;
    }
    if (event.type === 'REQUEST_FLAGGED_DUPLICATE') {
      const orig = payload.duplicateOfId
        ? `Duplicate of ${payload.duplicateOfId}`
        : 'Spatial match';
      return orig;
    }
    return `Entity ${event.entityType}: ${event.entityId}`;
  };

  return (
    <div
      className={`p-4 rounded-xl border transition-all text-left bg-[#141414] flex flex-col justify-between ${
        isSelected
          ? 'border-[#2DD4BF] ring-1 ring-[#2DD4BF]/30'
          : 'border-[#262626] hover:border-[#333333]'
      }`}
      data-testid={`event-card-${event.id}`}
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`p-1.5 rounded-lg flex items-center justify-center shrink-0 ${meta.badgeClass}`}
            >
              {meta.icon}
            </span>
            <div className="min-w-0">
              <span className="text-sm font-semibold text-[#FAFAFA] block leading-tight truncate">
                {meta.label}
              </span>
              <span className="text-[11px] font-geist-mono text-[#8A8A8A] truncate block">
                ID: {event.id}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 shrink-0">
            {getStatusBadge(event.processingStatus)}
            <span className="text-[10px] font-geist-mono text-[#8A8A8A] tabular-nums">
              {formatTimestamp(event.recordedAt || event.occurredAt)}
            </span>
          </div>
        </div>

        <p className="text-xs text-[#A3A3A3] mb-3 line-clamp-2 leading-relaxed">
          {renderSummary()}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#262626] text-[11px] font-geist-mono text-[#8A8A8A]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="bg-[#1C1C1C] border border-[#262626] px-2 py-0.5 rounded font-medium text-[#FAFAFA] truncate max-w-[180px]">
            {event.entityType}: {event.entityId}
          </span>
          <span>Actor: {event.actorType}</span>
        </div>

        {onSelect && (
          <button
            className="text-[#2DD4BF] hover:underline font-medium inline-flex items-center gap-0.5 shrink-0"
            onClick={() => onSelect(event)}
            type="button"
          >
            <span>View Impact</span>
            <IconChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
