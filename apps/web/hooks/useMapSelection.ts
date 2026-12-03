'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import type { RescueRequest } from '@floodrelay/shared';
import type { SelectedMapEntity } from '@/components/operator/map/LeafletMapCanvas';
import type { LivePollingStatus } from './useLivePolling';

export interface UseMapSelectionProps {
  requests: RescueRequest[];
  requestedId: string | null;
  autoSelectDefault?: boolean;
  requestsStatus?: LivePollingStatus;
}

const TRANSIENT_OR_UNLOADED_STATUSES = new Set<LivePollingStatus>([
  'INITIAL_LOADING',
  'OFFLINE',
  'UNAUTHORIZED',
  'FORBIDDEN',
]);

export function useMapSelection({
  requests,
  requestedId,
  autoSelectDefault = false,
  requestsStatus,
}: UseMapSelectionProps) {
  const focusedRequestIdRef = useRef<string | null>(
    requestedId && requests.some((r) => r.id === requestedId) ? requestedId : null,
  );
  const hasInitializedDefaultRef = useRef(false);

  const [selectedEntity, setSelectedEntityState] = useState<SelectedMapEntity>(() => {
    if (requestedId && requests.length > 0) {
      const target = requests.find((r) => r.id === requestedId);
      if (target) {
        return { type: 'incident', item: target };
      }
    }
    return null;
  });

  const [selectedResourceId, setSelectedResourceId] = useState<string | null>(null);

  // Changing selected entity automatically clears any selected resource
  const setSelectedEntity = useCallback((entity: SelectedMapEntity) => {
    setSelectedEntityState(entity);
    setSelectedResourceId(null);
  }, []);

  // Reconcile selected incident against the latest authoritative requests list:
  // clear stale selections when deleted/removed, or sync updated fields when modified.
  useEffect(() => {
    if (selectedEntity?.type !== 'incident') return;
    if (requestsStatus && TRANSIENT_OR_UNLOADED_STATUSES.has(requestsStatus)) {
      return;
    }

    const latestMatch = requests.find((r) => r.id === selectedEntity.item.id);
    if (!latestMatch) {
      setSelectedEntityState(null);
      setSelectedResourceId(null);
      return;
    }

    if (latestMatch !== selectedEntity.item) {
      setSelectedEntityState({ type: 'incident', item: latestMatch });
    }
  }, [requests, requestsStatus, selectedEntity]);

  useEffect(() => {
    if (requests.length === 0) return;

    // 1. If a requestId query param is specified and hasn't been focused yet
    if (requestedId && focusedRequestIdRef.current !== requestedId) {
      const target = requests.find((r) => r.id === requestedId);
      if (target) {
        focusedRequestIdRef.current = requestedId;
        setSelectedEntityState({ type: 'incident', item: target });
        setSelectedResourceId(null);
        return;
      }
      // If target requestedId does not match any current request, mark focused so we don't repeatedly search
      focusedRequestIdRef.current = requestedId;
    }

    // 2. Default fallback selection only when explicitly opted in (disabled by default)
    if (autoSelectDefault && !requestedId && !hasInitializedDefaultRef.current) {
      hasInitializedDefaultRef.current = true;
      const firstCritical = requests.find((r) => r.urgency === 'CRITICAL') || requests[0];
      if (firstCritical) {
        setSelectedEntityState({ type: 'incident', item: firstCritical });
        setSelectedResourceId(null);
      }
    }
  }, [requests, requestedId, autoSelectDefault]);

  return {
    selectedEntity,
    setSelectedEntity,
    selectedResourceId,
    setSelectedResourceId,
    focusedRequestIdRef,
    hasInitializedDefaultRef,
  };
}
