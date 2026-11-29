'use client';

import { useState, useEffect, useRef } from 'react';
import type { RescueRequest } from '@floodrelay/shared';
import type { SelectedMapEntity } from '@/components/operator/map/LeafletMapCanvas';

export interface UseMapSelectionProps {
  requests: RescueRequest[];
  requestedId: string | null;
  autoSelectDefault?: boolean;
}

export function useMapSelection({
  requests,
  requestedId,
  autoSelectDefault = false,
}: UseMapSelectionProps) {
  const focusedRequestIdRef = useRef<string | null>(requestedId);
  const hasInitializedDefaultRef = useRef(false);

  const [selectedEntity, setSelectedEntity] = useState<SelectedMapEntity>(() => {
    if (requestedId && requests.length > 0) {
      const target = requests.find((r) => r.id === requestedId);
      if (target) {
        return { type: 'incident', item: target };
      }
    }
    return null;
  });

  useEffect(() => {
    if (requests.length === 0) return;

    // 1. If a requestId query param is specified and hasn't been focused yet
    if (requestedId && focusedRequestIdRef.current !== requestedId) {
      const target = requests.find((r) => r.id === requestedId);
      if (target) {
        focusedRequestIdRef.current = requestedId;
        setSelectedEntity({ type: 'incident', item: target });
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
        setSelectedEntity({ type: 'incident', item: firstCritical });
      }
    }
  }, [requests, requestedId, autoSelectDefault]);

  return { selectedEntity, setSelectedEntity, focusedRequestIdRef, hasInitializedDefaultRef };
}
