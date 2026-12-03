'use client';

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import type { UrgencyLevel, ResourceType } from '@floodrelay/shared';
import { apiClient } from '@/lib/api/client';
import type { AssignmentRecord } from '@/lib/api/types';
import LeafletMapWrapper from '@/components/operator/map/LeafletMapWrapper';
import type {
  MapLayers,
  StagedAsset,
  StagedShelter,
} from '@/components/operator/map/LeafletMapCanvas';
import {
  extractRepairStops,
  findRouteForRequestAndResource,
  formatDistanceKm,
  formatDurationMinutes,
  getRouteDisplayMetrics,
  getRouteSourceLabel,
  isRepairAssignment,
  summarizeAssignmentRoutes,
  type RouteMode,
} from '@/components/operator/map/routeDisplay';
import { MapInspectorDrawer } from '@/components/operator/map/MapInspectorDrawer';
import { PointToPointRoutePlanner } from '@/components/operator/map/PointToPointRoutePlanner';
import {
  buildRoutePoints,
  resolvePointToPointRoute,
  type PointToPointRoute,
} from '@/components/operator/map/pointToPointRouting';
import { useLiveRequests } from '@/hooks/useLiveRequests';
import { useLiveAssignments } from '@/hooks/useLiveAssignments';
import { useFloodForecast } from '@/hooks/useFloodForecast';
import { useMapSelection } from '@/hooks/useMapSelection';
import { LiveStatusIndicator } from '@/components/operator/LiveStatusIndicator';
import type { LivePollingStatus } from '@/hooks/useLivePolling';
import { useOperatorTheme } from '@/lib/theme/OperatorThemeContext';
import {
  IconPlus,
  IconFleet,
  IconInfo,
  IconEvents,
  IconHazard,
  IconAssignments,
  IconChevronRight,
} from '@/components/operator/OperatorIcons';
import {
  STAGED_SECTOR_BLOCKED_ZONES,
  MAP_SCENARIO_NAME,
  MAP_SCENARIO_COORDINATES,
} from '@/lib/fixtures/mapReferenceData';
import {
  getFleetProvenanceLabels,
  getShelterProvenanceLabels,
  mapLiveResourcesToAssets,
  mapLiveSheltersToMapShelters,
  resolveMapFleetAndShelters,
  resolveMissingPlanRequestOutcome,
  type MapResourceLoadState,
} from '@/components/operator/map/mapDataState';

function OperatorMapContent() {
  // Live polling for requests and assignments
  const {
    data: requests = [],
    status: requestsStatus,
    lastUpdated: requestsUpdated,
    isRefreshing: requestsRefreshing,
    refresh: refreshRequests,
  } = useLiveRequests({ intervalMs: 20000 });

  const {
    data: assignments = [],
    status: assignmentsStatus,
    lastUpdated: assignmentsUpdated,
    isRefreshing: assignmentsRefreshing,
    refresh: refreshAssignments,
  } = useLiveAssignments({ intervalMs: 20000 });

  const {
    data: forecastContext,
    status: forecastStatus,
    error: forecastError,
  } = useFloodForecast();

  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>('');
  const [selectedAssignmentDetail, setSelectedAssignmentDetail] = useState<AssignmentRecord | null>(
    null,
  );
  // Route display mode: 'ROAD' (OSRM road network) vs 'DIRECT' (Straight-line direct transit vector)
  const [routeMode, setRouteMode] = useState<RouteMode>('ROAD');
  const [isPlanningAssignment, setIsPlanningAssignment] = useState(false);

  // Live fleet and shelters loading from authoritative DB (no silent simulated replacement)
  const [liveFleet, setLiveFleet] = useState<StagedAsset[]>([]);
  const [liveShelters, setLiveShelters] = useState<StagedShelter[]>([]);
  const [fleetLoadState, setFleetLoadState] = useState<MapResourceLoadState>('loading');
  const [sheltersLoadState, setSheltersLoadState] = useState<MapResourceLoadState>('loading');
  const [fleetLoadError, setFleetLoadError] = useState<string | null>(null);
  const [sheltersLoadError, setSheltersLoadError] = useState<string | null>(null);
  const [showDemoFallback, setShowDemoFallback] = useState<boolean>(false);

  const loadLiveFleetAndShelters = useCallback(async (signal?: AbortSignal) => {
    setFleetLoadState('loading');
    setSheltersLoadState('loading');
    setFleetLoadError(null);
    setSheltersLoadError(null);

    await Promise.all([
      apiClient
        .listResources(undefined, signal)
        .then((resList) => {
          if (signal?.aborted) return;
          setLiveFleet(Array.isArray(resList) ? mapLiveResourcesToAssets(resList) : []);
          setFleetLoadState('loaded');
        })
        .catch((err: unknown) => {
          if (signal?.aborted) return;
          setLiveFleet([]);
          setFleetLoadState('error');
          setFleetLoadError(
            err instanceof Error
              ? err.message
              : 'Failed to load authoritative rescue fleet from API.',
          );
        }),
      apiClient
        .listShelters(signal)
        .then((shelterList) => {
          if (signal?.aborted) return;
          setLiveShelters(
            Array.isArray(shelterList) ? mapLiveSheltersToMapShelters(shelterList) : [],
          );
          setSheltersLoadState('loaded');
        })
        .catch((err: unknown) => {
          if (signal?.aborted) return;
          setLiveShelters([]);
          setSheltersLoadState('error');
          setSheltersLoadError(
            err instanceof Error
              ? err.message
              : 'Failed to load authoritative relief shelters from API.',
          );
        }),
    ]);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadLiveFleetAndShelters(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadLiveFleetAndShelters]);

  const {
    fleet: combinedFleet,
    shelters: baseResolvedShelters,
    isUsingDemoFleetFallback,
    isUsingDemoShelterFallback,
  } = useMemo(
    () =>
      resolveMapFleetAndShelters({
        liveFleet,
        fleetLoadState,
        liveShelters,
        sheltersLoadState,
        showDemoFallback,
      }),
    [liveFleet, fleetLoadState, liveShelters, sheltersLoadState, showDemoFallback],
  );

  // Combined shelters including dropoff shelters from active assignment
  const combinedShelters = useMemo(() => {
    const list = [...baseResolvedShelters];
    if (selectedAssignmentDetail?.routes) {
      for (const r of selectedAssignmentDetail.routes) {
        for (const s of r.stops || []) {
          if (s.type === 'DROPOFF' && !list.some((item) => item.id === s.targetId)) {
            list.push({
              id: s.targetId,
              name:
                s.targetId === 'sh_in_ncr_live_1'
                  ? 'Delhi Camp Live 1 (Relief Shelter)'
                  : `Shelter (${s.targetId})`,
              lat: s.lat,
              lng: s.lng,
              capacity: 100,
              availableBeds: 100,
              status: 'Operational',
              source: 'REAL',
            });
          }
        }
      }
    }
    return list;
  }, [baseResolvedShelters, selectedAssignmentDetail]);

  const fleetProvenanceLabels = useMemo(
    () => getFleetProvenanceLabels(combinedFleet),
    [combinedFleet],
  );
  const shelterProvenanceLabels = useMemo(
    () => getShelterProvenanceLabels(combinedShelters),
    [combinedShelters],
  );

  // Resource type map for non-road vs road vehicle distinction
  const resourceTypeMap = useMemo(() => {
    const map = new Map<string, string>();
    combinedFleet.forEach((f) => map.set(f.id, f.type));
    return map;
  }, [combinedFleet]);

  // Sync selected assignment initially
  useEffect(() => {
    if (assignments.length > 0 && !selectedAssignmentId) {
      setSelectedAssignmentId(assignments[0].id);
    }
  }, [assignments, selectedAssignmentId]);

  // Fetch full assignment details (including routes[] and Task B RouteGeometry) for the selected plan
  useEffect(() => {
    if (!selectedAssignmentId) {
      setSelectedAssignmentDetail(null);
      return;
    }

    const controller = new AbortController();
    apiClient
      .getAssignment(selectedAssignmentId, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) {
          setSelectedAssignmentDetail(detail);
        }
      })
      .catch(() => {
        // Ignore aborts/errors; fall back cleanly to summary record
      });

    return () => {
      controller.abort();
    };
  }, [selectedAssignmentId, assignmentsUpdated]);

  const searchParams = useSearchParams();
  const requestedId = searchParams.get('requestId');
  const { selectedEntity, setSelectedEntity, selectedResourceId, setSelectedResourceId } =
    useMapSelection({ requests, requestedId, requestsStatus });

  // Planning error status and planned route state for the selected request
  const [planningError, setPlanningError] = useState<{
    requestId: string;
    reason: string;
    message?: string;
  } | null>(null);
  const [staleSelectionNotice, setStaleSelectionNotice] = useState<string | null>(null);
  const [hasPlannedRoute, setHasPlannedRoute] = useState<boolean>(false);

  // Point-to-Point Route Planner state
  const [p2pStartId, setP2pStartId] = useState<string>('');
  const [p2pDestId, setP2pDestId] = useState<string>('');
  const [activeP2pRoute, setActiveP2pRoute] = useState<PointToPointRoute | null>(null);
  const [p2pError, setP2pError] = useState<string | null>(null);
  const [isCalculatingP2p, setIsCalculatingP2p] = useState<boolean>(false);

  // Clear active route and planning error whenever selected entity changes
  useEffect(() => {
    setSelectedResourceId(null);
    setHasPlannedRoute(false);
    setPlanningError(null);
  }, [
    selectedEntity?.item && 'id' in selectedEntity.item ? selectedEntity.item.id : null,
    setSelectedResourceId,
  ]);

  // Build selectable points for the Route Planner
  const { startingPoints, destinationPoints, allPoints } = useMemo(() => {
    return buildRoutePoints(combinedFleet, combinedShelters, requests);
  }, [combinedFleet, combinedShelters, requests]);

  // Point-to-Point selection handlers: changing either point immediately clears the active route
  const handleSelectP2pStart = useCallback((id: string) => {
    setP2pStartId(id);
    setActiveP2pRoute(null);
    setP2pError(null);
  }, []);

  const handleSelectP2pDest = useCallback((id: string) => {
    setP2pDestId(id);
    setActiveP2pRoute(null);
    setP2pError(null);
  }, []);

  const handleSwapP2pPoints = useCallback(() => {
    setP2pStartId((prevStart) => {
      const newStart = p2pDestId;
      setP2pDestId(prevStart);
      return newStart;
    });
    setActiveP2pRoute(null);
    setP2pError(null);
  }, [p2pDestId]);

  const handleClearP2pRoute = useCallback(() => {
    setP2pStartId('');
    setP2pDestId('');
    setActiveP2pRoute(null);
    setP2pError(null);
  }, []);

  const handleShowP2pRoute = useCallback(async () => {
    if (!p2pStartId || !p2pDestId) return;
    const origin = allPoints.get(p2pStartId);
    const destination = allPoints.get(p2pDestId);

    if (!origin || !destination) {
      setP2pError('Please select both a starting point and destination.');
      return;
    }

    if (origin.id === destination.id) {
      setP2pError('Starting point and destination cannot be the same entity.');
      setActiveP2pRoute(null);
      return;
    }

    setIsCalculatingP2p(true);
    setP2pError(null);

    try {
      const res = await resolvePointToPointRoute({
        origin,
        destination,
        mode: routeMode,
        assignments,
        resourceTypeMap,
      });

      if (res.route) {
        setActiveP2pRoute(res.route);
        setP2pError(null);
      } else {
        setActiveP2pRoute(null);
        setP2pError(res.error || 'Failed to calculate route between selected points.');
      }
    } catch (err: unknown) {
      setActiveP2pRoute(null);
      setP2pError(err instanceof Error ? err.message : 'Error calculating route.');
    } finally {
      setIsCalculatingP2p(false);
    }
  }, [p2pStartId, p2pDestId, allPoints, routeMode, assignments, resourceTypeMap]);

  // Marker click convenience helper: clicking markers on the map populates start or destination
  const handleSelectPointForPlanner = useCallback(
    (id: string) => {
      if (!p2pStartId) {
        setP2pStartId(id);
        setActiveP2pRoute(null);
        setP2pError(null);
      } else if (!p2pDestId && p2pStartId !== id) {
        setP2pDestId(id);
        setActiveP2pRoute(null);
        setP2pError(null);
      }
    },
    [p2pStartId, p2pDestId],
  );

  // When routeMode changes globally, invalidate any active point-to-point route
  // The operator must explicitly click "Show Route" for the newly selected mode
  useEffect(() => {
    setActiveP2pRoute(null);
    setP2pError(null);
  }, [routeMode]);

  const handleSwitchP2pRouteMode = useCallback((mode: RouteMode) => {
    setRouteMode(mode);
    setActiveP2pRoute(null);
    setP2pError(null);
  }, []);

  // Switch to road mode and retry fetching geometry
  const handleSwitchToRoadMode = useCallback(async () => {
    setRouteMode('ROAD');
    if (selectedAssignmentId) {
      try {
        const detail = await apiClient.getAssignment(selectedAssignmentId);
        setSelectedAssignmentDetail(detail);
      } catch {
        // ignore
      }
    }
  }, [selectedAssignmentId]);

  // Propose an assignment from the map for the selected incident and auto-display its route
  const handlePlanAssignment = useCallback(async () => {
    if (!selectedEntity || selectedEntity.type !== 'incident') return;
    const currentReqId = selectedEntity.item.id;
    setIsPlanningAssignment(true);
    setPlanningError(null);
    setStaleSelectionNotice(null);

    try {
      const proposed = await apiClient.proposeAssignment({
        algorithm: 'cluster-allocation',
        includeUnverified: true,
      });
      await refreshAssignments();

      if (proposed?.id) {
        setSelectedAssignmentId(proposed.id);
        setSelectedAssignmentDetail(proposed);

        const servesReq = (r: {
          servedRequestIds?: string[];
          stops?: Array<{ targetId?: string }>;
        }) =>
          Boolean(
            (r.servedRequestIds && r.servedRequestIds.includes(currentReqId)) ||
            (r.stops && r.stops.some((s) => s.targetId === currentReqId)),
          );

        const matchingRoute = proposed.routes?.find(servesReq);

        if (matchingRoute) {
          setSelectedResourceId(matchingRoute.resourceId);
          setHasPlannedRoute(true);
          setPlanningError(null);
        } else {
          setSelectedResourceId(null);
          setHasPlannedRoute(false);
          const unservedItem = proposed.unserved?.find((u) => u.requestId === currentReqId);
          if (unservedItem) {
            setPlanningError({
              requestId: currentReqId,
              reason: unservedItem.reason,
              message: unservedItem.details,
            });
          } else {
            // Request was neither served nor listed in unserved: refresh requests and inspect why
            let freshRequests = requests;
            try {
              const [fetched] = await Promise.all([apiClient.listRequests(), refreshRequests()]);
              if (Array.isArray(fetched)) {
                freshRequests = fetched;
              }
            } catch {
              await refreshRequests();
            }

            const outcome = resolveMissingPlanRequestOutcome(currentReqId, freshRequests);
            if (outcome.shouldClearSelection) {
              setSelectedEntity(null);
              setPlanningError(null);
              setStaleSelectionNotice(outcome.message);
            } else {
              setPlanningError({
                requestId: currentReqId,
                reason: outcome.reason,
                message: outcome.message,
              });
            }
          }
        }
      }
    } catch (err: unknown) {
      console.error('Failed to plan assignment:', err);
      setSelectedResourceId(null);
      setHasPlannedRoute(false);
      setPlanningError({
        requestId: currentReqId,
        reason: 'SOLVER_REQUEST_FAILED',
        message: err instanceof Error ? err.message : 'Assignment planning request failed.',
      });
    } finally {
      setIsPlanningAssignment(false);
    }
  }, [
    selectedEntity,
    requests,
    refreshAssignments,
    refreshRequests,
    setSelectedEntity,
    setSelectedResourceId,
  ]);

  // Aggregate live status
  const liveStatus: LivePollingStatus =
    requestsStatus === 'OFFLINE' || assignmentsStatus === 'OFFLINE'
      ? 'OFFLINE'
      : requestsStatus === 'UNAUTHORIZED' || assignmentsStatus === 'UNAUTHORIZED'
        ? 'UNAUTHORIZED'
        : requestsStatus === 'FORBIDDEN' || assignmentsStatus === 'FORBIDDEN'
          ? 'FORBIDDEN'
          : requestsStatus === 'REFRESHING' || assignmentsStatus === 'REFRESHING'
            ? 'REFRESHING'
            : requestsStatus === 'STALE' || assignmentsStatus === 'STALE'
              ? 'STALE'
              : requestsStatus === 'INITIAL_LOADING' || assignmentsStatus === 'INITIAL_LOADING'
                ? 'INITIAL_LOADING'
                : 'UP_TO_DATE';

  const lastUpdated = requestsUpdated || assignmentsUpdated;
  const isRefreshing = requestsRefreshing || assignmentsRefreshing;

  const refreshAll = useCallback(async () => {
    await Promise.all([
      refreshRequests(),
      refreshAssignments(),
      loadLiveFleetAndShelters(),
    ]);
  }, [refreshRequests, refreshAssignments, loadLiveFleetAndShelters]);

  // Layers and filters
  const [layers, setLayers] = useState<MapLayers>({
    incidents: true,
    craft: true,
    shelters: true,
    routes: true,
    blockages: true,
    repairOverlay: false,
    floodForecast: false,
  });
  // Master layer visibility state: controls simultaneous overlay show/hide while preserving individual layer preferences
  const [masterVisible, setMasterVisible] = useState<boolean>(true);

  // Master collapsible Map Overview panel state (expanded by default)
  const [isOverviewExpanded, setIsOverviewExpanded] = useState<boolean>(true);

  // Overlays are considered visible when masterVisible is true and at least one individual layer is enabled
  const hasAnyLayerEnabled = useMemo(() => Object.values(layers).some(Boolean), [layers]);
  const masterOverlaysVisible = masterVisible && hasAnyLayerEnabled;

  // Effective layer map passed to Leaflet canvas and contextual overlay cards
  const effectiveLayers = useMemo<MapLayers>(() => {
    if (!masterOverlaysVisible) {
      return {
        incidents: false,
        craft: false,
        shelters: false,
        routes: false,
        blockages: false,
        repairOverlay: false,
        floodForecast: false,
      };
    }
    return layers;
  }, [masterOverlaysVisible, layers]);

  // Master toggle handler: switches between "Hide All Layers" and "Show All Layers"
  const toggleAllLayers = useCallback(() => {
    if (masterOverlaysVisible) {
      setMasterVisible(false);
    } else {
      setMasterVisible(true);
      // If all individual layers happen to be false, restore standard default active layers
      setLayers((prev) => {
        const hasAny = Object.values(prev).some(Boolean);
        if (!hasAny) {
          return {
            incidents: true,
            craft: true,
            shelters: true,
            routes: true,
            blockages: true,
            repairOverlay: false,
            floodForecast: false,
          };
        }
        return prev;
      });
    }
  }, [masterOverlaysVisible]);
  const [urgencyFilter, setUrgencyFilter] = useState<'ALL' | UrgencyLevel>('ALL');
  // Light Google-like Standard OSM is the default basemap; Dark Tactical remains selectable.
  const [tileTheme, setTileTheme] = useState<'dark' | 'standard'>('standard');
  const { isLight: isOperatorLight } = useOperatorTheme();
  const hudCardClass =
    'bg-[#141414]/95 backdrop-blur-md border border-[#262626] text-[#FAFAFA] shadow-2xl';

  // Map control trigger for programmatic movement
  const [actionTrigger, setActionTrigger] = useState<{
    type: 'fit' | 'center-critical' | 'zoom-in' | 'zoom-out';
    id: number;
  } | null>(null);

  const triggerAction = (type: 'fit' | 'center-critical' | 'zoom-in' | 'zoom-out') => {
    setActionTrigger({ type, id: Date.now() });
  };

  const toggleLayer = (layer: keyof MapLayers) => {
    setLayers((prev) => ({ ...prev, [layer]: !prev[layer] }));
  };

  // Real repair proposals / assignments recorded in the dispatch database
  const repairAssignments = useMemo(() => {
    return assignments.filter(isRepairAssignment);
  }, [assignments]);

  const [selectedRepairAssignmentId, setSelectedRepairAssignmentId] = useState<string>('');
  const [selectedRepairAssignmentDetail, setSelectedRepairAssignmentDetail] =
    useState<AssignmentRecord | null>(null);
  const [activeRepairRouteIndex, setActiveRepairRouteIndex] = useState<number>(0);

  // Sync selected repair assignment
  useEffect(() => {
    if (repairAssignments.length > 0) {
      if (
        !selectedRepairAssignmentId ||
        !repairAssignments.some((r) => r.id === selectedRepairAssignmentId)
      ) {
        setSelectedRepairAssignmentId(repairAssignments[0].id);
        setActiveRepairRouteIndex(0);
      }
    } else {
      setSelectedRepairAssignmentId('');
      setSelectedRepairAssignmentDetail(null);
      setActiveRepairRouteIndex(0);
    }
  }, [repairAssignments, selectedRepairAssignmentId]);

  // Fetch full hydrated assignment details (including OSRM route geometries) for the repair proposal
  useEffect(() => {
    if (!selectedRepairAssignmentId) {
      setSelectedRepairAssignmentDetail(null);
      return;
    }

    const controller = new AbortController();
    apiClient
      .getAssignment(selectedRepairAssignmentId, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) {
          setSelectedRepairAssignmentDetail(detail);
        }
      })
      .catch(() => {
        // ignore aborts or errors
      });

    return () => {
      controller.abort();
    };
  }, [selectedRepairAssignmentId, assignmentsUpdated]);

  const selectedRepairAssignmentSummary = useMemo(() => {
    return (
      repairAssignments.find((a) => a.id === selectedRepairAssignmentId) ||
      repairAssignments[0] ||
      null
    );
  }, [repairAssignments, selectedRepairAssignmentId]);

  const selectedRepairAssignment = useMemo(() => {
    if (
      selectedRepairAssignmentDetail &&
      selectedRepairAssignmentDetail.id === selectedRepairAssignmentId
    ) {
      return selectedRepairAssignmentDetail;
    }
    return selectedRepairAssignmentSummary;
  }, [selectedRepairAssignmentDetail, selectedRepairAssignmentId, selectedRepairAssignmentSummary]);

  const activeRepairRoute = useMemo(() => {
    if (!selectedRepairAssignment?.routes || selectedRepairAssignment.routes.length === 0) {
      return null;
    }
    return (
      selectedRepairAssignment.routes[activeRepairRouteIndex] ||
      selectedRepairAssignment.routes[0] ||
      null
    );
  }, [selectedRepairAssignment, activeRepairRouteIndex]);

  const activeRepairRouteMetrics = useMemo(() => {
    if (!activeRepairRoute) return null;
    return getRouteDisplayMetrics(activeRepairRoute, routeMode, undefined, resourceTypeMap);
  }, [activeRepairRoute, routeMode, resourceTypeMap]);

  const activeRepairStops = useMemo(() => {
    if (!activeRepairRoute) return [];
    return extractRepairStops(activeRepairRoute);
  }, [activeRepairRoute]);

  // Selected assignment record (prefer hydrated detail with Task B routes & RouteGeometry)
  const selectedAssignmentSummary = useMemo(() => {
    return assignments.find((a) => a.id === selectedAssignmentId) || assignments[0] || null;
  }, [assignments, selectedAssignmentId]);

  const selectedAssignment = useMemo(() => {
    if (selectedAssignmentDetail && selectedAssignmentDetail.id === selectedAssignmentId) {
      return selectedAssignmentDetail;
    }
    return selectedAssignmentSummary;
  }, [selectedAssignmentDetail, selectedAssignmentId, selectedAssignmentSummary]);

  // Route serving the focused incident AND selected individual resource
  const activeRouteForIncident = useMemo(() => {
    if (activeP2pRoute) return null;
    if (selectedEntity?.type !== 'incident' || !selectedResourceId || !selectedAssignment?.routes) {
      return null;
    }
    const reqId = selectedEntity.item.id;
    return findRouteForRequestAndResource(
      selectedAssignment.routes,
      reqId,
      selectedResourceId,
      combinedFleet,
      combinedShelters,
    );
  }, [
    selectedEntity,
    selectedResourceId,
    selectedAssignment,
    combinedFleet,
    combinedShelters,
    activeP2pRoute,
  ]);

  const activeRouteMetrics = useMemo(() => {
    if (!activeRouteForIncident) return null;
    return getRouteDisplayMetrics(activeRouteForIncident, routeMode, undefined, resourceTypeMap);
  }, [activeRouteForIncident, routeMode, resourceTypeMap]);

  const assignedResource = useMemo(() => {
    if (selectedResourceId) {
      const fromFleet = combinedFleet.find(
        (f) =>
          f.id === selectedResourceId ||
          f.id.toLowerCase() === selectedResourceId.toLowerCase() ||
          f.name.toLowerCase().includes(selectedResourceId.toLowerCase()),
      );
      if (fromFleet) return fromFleet;
      const fromShelters = combinedShelters.find(
        (s) =>
          s.id === selectedResourceId ||
          s.id.toLowerCase() === selectedResourceId.toLowerCase() ||
          s.name.toLowerCase().includes(selectedResourceId.toLowerCase()),
      );
      if (fromShelters) {
        return {
          id: fromShelters.id,
          name: fromShelters.name,
          type: 'SHELTER' as unknown as ResourceType,
        };
      }
    }
    if (!activeRouteForIncident) return null;
    return combinedFleet.find((f) => f.id === activeRouteForIncident.resourceId) || null;
  }, [selectedResourceId, activeRouteForIncident, combinedFleet, combinedShelters]);

  const assignedResourceName = useMemo(() => {
    if (assignedResource?.name) return assignedResource.name;
    if (activeRouteForIncident?.resourceId === 'res_truck_ncr_1') return 'Delhi Rescue Truck 1';
    if (selectedResourceId === 'res_truck_ncr_1') return 'Delhi Rescue Truck 1';
    if (selectedResourceId === 'sh_in_ncr_live_1') return 'Delhi Camp Live 1 (Relief Shelter)';
    return activeRouteForIncident?.resourceId || selectedResourceId || null;
  }, [assignedResource, activeRouteForIncident, selectedResourceId]);

  const assignedResourceType =
    assignedResource?.type ||
    (activeRouteForIncident?.resourceId
      ? resourceTypeMap.get(activeRouteForIncident.resourceId)
      : null) ||
    'HIGH_WATER_VEHICLE';

  const routeSummary = useMemo(
    () => summarizeAssignmentRoutes(selectedAssignment?.routes ?? [], routeMode, resourceTypeMap),
    [selectedAssignment, routeMode, resourceTypeMap],
  );

  const hasUnavailableRoadSegments = routeSummary.hasUnavailableRoadSegments;

  // Filtered requests count
  const filteredRequestsCount = useMemo(() => {
    return requests.filter((r) => {
      if (urgencyFilter !== 'ALL' && r.urgency !== urgencyFilter) return false;
      return true;
    }).length;
  }, [requests, urgencyFilter]);

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] relative overflow-hidden select-none bg-[#0A0A0A] text-[#FAFAFA]">
      {/* Top Banner Notice: Sector Status & Live Timestamp */}
      <div className="px-4 py-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs z-30 shrink-0 bg-[#141414] border-b border-[#262626] text-[#FAFAFA]">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`w-2 h-2 rounded-full animate-pulse ${
              isUsingDemoFleetFallback || isUsingDemoShelterFallback
                ? 'bg-[#FBBF24]'
                : 'bg-[#4ADE80]'
            }`}
          />
          <span className="font-semibold text-[#FAFAFA]">
            {isUsingDemoFleetFallback || isUsingDemoShelterFallback
              ? MAP_SCENARIO_NAME
              : 'Delhi NCR Flood Operations — Live PostGIS View'}
          </span>
          <span className="text-[#525252] hidden sm:inline">·</span>
          <span className="font-geist-mono text-[11px] hidden md:inline text-[#8A8A8A]">
            {MAP_SCENARIO_COORDINATES}
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            data-testid="map-provenance-banner-badge"
            className={`px-2 py-0.5 rounded text-[10px] font-geist-mono font-medium flex items-center gap-1.5 border bg-[#1C1C1C] border-[#262626] ${
              isUsingDemoFleetFallback || isUsingDemoShelterFallback
                ? 'text-[#FBBF24]'
                : 'text-[#2DD4BF]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isUsingDemoFleetFallback || isUsingDemoShelterFallback
                  ? 'bg-[#FBBF24]'
                  : 'bg-[#2DD4BF]'
              }`}
            />
            {isUsingDemoFleetFallback || isUsingDemoShelterFallback
              ? 'DEMO FALLBACK ACTIVE · SIMULATED REFERENCE DATA'
              : `LIVE DB · FLEET: ${fleetProvenanceLabels.badgeLabel} · SHELTERS: ${shelterProvenanceLabels.badgeLabel}`}
          </span>
          <LiveStatusIndicator
            status={liveStatus}
            lastUpdated={lastUpdated}
            onRefresh={refreshAll}
            isRefreshing={isRefreshing}
          />
        </div>
      </div>

      {/* Explicit Loading / Error / Stale Selection Notices (Never silently replace with demo data) */}
      {(fleetLoadState === 'loading' ||
        sheltersLoadState === 'loading' ||
        fleetLoadState === 'error' ||
        sheltersLoadState === 'error' ||
        staleSelectionNotice) && (
        <div className="px-4 py-2 bg-[#141414] border-b border-[#262626] flex flex-col gap-1.5 text-xs z-30 shrink-0">
          {(fleetLoadState === 'loading' || sheltersLoadState === 'loading') && (
            <div
              data-testid="live-resources-loading-notice"
              className="flex items-center gap-2 text-[#A3A3A3] font-geist-mono text-[11px]"
            >
              <span className="w-2 h-2 rounded-full bg-[#38BDF8] animate-pulse" />
              <span>Loading authoritative fleet and shelter inventory from PostgreSQL...</span>
            </div>
          )}

          {(fleetLoadState === 'error' || sheltersLoadState === 'error') && (
            <div
              data-testid="live-resources-error-banner"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 rounded-lg bg-[#F87171]/10 border border-[#F87171]/30 text-[#FAFAFA]"
            >
              <div className="flex items-start gap-2">
                <IconInfo className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#F87171]">
                    {isUsingDemoFleetFallback || isUsingDemoShelterFallback
                      ? 'Demo Reference Fallback Active (SIMULATED) — Live API Unavailable: '
                      : 'Live Fleet / Shelter Inventory Unavailable: '}
                  </span>
                  <span className="text-[#E5E5E5]">
                    {fleetLoadError ||
                      sheltersLoadError ||
                      'Could not load authoritative database inventory.'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void loadLiveFleetAndShelters()}
                  className="px-2.5 py-1 rounded bg-[#1C1C1C] hover:bg-[#232323] border border-[#333333] text-[#FAFAFA] text-[11px] font-medium cursor-pointer"
                >
                  Retry Live API
                </button>
                <button
                  type="button"
                  data-testid="toggle-demo-fallback-btn"
                  onClick={() => setShowDemoFallback((v) => !v)}
                  className="px-2.5 py-1 rounded bg-[#FBBF24]/15 hover:bg-[#FBBF24]/25 border border-[#FBBF24]/40 text-[#FBBF24] text-[11px] font-medium cursor-pointer"
                >
                  {showDemoFallback
                    ? 'Hide Demo Reference (SIMULATED)'
                    : 'Load Demo Reference (SIMULATED)'}
                </button>
              </div>
            </div>
          )}

          {staleSelectionNotice && (
            <div
              data-testid="stale-selection-notice"
              className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#FBBF24]/10 border border-[#FBBF24]/30 text-[#FBBF24]"
            >
              <div className="flex items-center gap-2">
                <IconInfo className="w-4 h-4 shrink-0" />
                <span>{staleSelectionNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setStaleSelectionNotice(null)}
                className="px-2 py-0.5 rounded bg-[#1C1C1C] border border-[#333333] text-[#FAFAFA] text-[11px] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Map Canvas and Inspector Workspace */}
      <div className="flex-1 relative flex overflow-hidden">
        {/* MAP CANVAS */}
        <div className="flex-1 relative h-full overflow-hidden bg-[#0A0A0A]">
          {/* Top-left Floating Layer & Filter Controls */}
          <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 max-w-[calc(100%-22rem)] md:max-w-md xl:max-w-xl">
            {/* Collapsed State: Compact Toggle Button to Show Map Overview */}
            {!isOverviewExpanded && (
              <div>
                <button
                  type="button"
                  data-testid="show-map-overview-btn"
                  onClick={() => setIsOverviewExpanded(true)}
                  aria-expanded={false}
                  aria-controls="map-overlays-panel"
                  className={`${hudCardClass} inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium text-xs hover:bg-[#1C1C1C] transition-all cursor-pointer`}
                  title="Show Map Overview panel"
                >
                  <span className="w-2 h-2 rounded-full bg-[#2DD4BF]" />
                  <span>Show Map Overview</span>
                </button>
              </div>
            )}

            {/* Expanded State: Full MAP OVERLAYS Panel */}
            {isOverviewExpanded && (
              <div
                id="map-overlays-panel"
                data-testid="map-overlays-panel"
                className={`${hudCardClass} p-2.5 rounded-xl flex flex-col gap-2 text-xs transition-all duration-200 ease-in-out`}
              >
                {/* Panel Header with Title, Master Layer Toggle, and Hide Overview Button */}
                <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-[#262626]">
                  <div className="flex items-center gap-1.5 font-semibold font-geist-mono text-[11px] uppercase tracking-wider text-[#A3A3A3]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2DD4BF]" />
                    <span>MAP OVERLAYS</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="master-layer-toggle-btn"
                      onClick={toggleAllLayers}
                      aria-label={masterOverlaysVisible ? 'Hide All Layers' : 'Show All Layers'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium text-xs transition-all cursor-pointer border ${
                        masterOverlaysVisible
                          ? 'bg-[#1C1C1C] hover:bg-[#232323] text-[#FAFAFA] border-[#333333]'
                          : 'bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A] border-[#FAFAFA]'
                      }`}
                      title={
                        masterOverlaysVisible
                          ? 'Hide all map overlays while preserving layer preferences'
                          : 'Show all previously enabled map overlays'
                      }
                    >
                      <span>{masterOverlaysVisible ? 'Hide All Layers' : 'Show All Layers'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="hide-map-overview-btn"
                      onClick={() => setIsOverviewExpanded(false)}
                      aria-expanded={true}
                      aria-controls="map-overlays-panel"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium text-xs transition-colors cursor-pointer bg-[#1C1C1C] hover:bg-[#232323] text-[#A3A3A3] hover:text-[#FAFAFA] border border-[#262626]"
                      title="Hide Map Overview panel"
                    >
                      <span>Hide Map Overview</span>
                    </button>
                  </div>
                </div>

                {/* Individual Layer Checkbox Group */}
                <div className="flex items-center gap-2 flex-wrap">
                  <label
                    data-testid="layer-incidents"
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border bg-[#F87171]/10 border-[#F87171]/30 text-[#FAFAFA] cursor-pointer hover:bg-[#F87171]/20 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={layers.incidents}
                      onChange={() => toggleLayer('incidents')}
                      className="rounded accent-[#F87171] w-3.5 h-3.5 cursor-pointer"
                    />
                    <span className="h-2 w-2 rounded-full bg-[#F87171] animate-pulse" />
                    <span className="font-medium">Distress Incidents</span>
                    <span className="ml-0.5 px-1.5 py-0.2 rounded bg-[#F87171] text-[#0A0A0A] font-geist-mono text-[10px] font-semibold tabular-nums">
                      {filteredRequestsCount}
                    </span>
                  </label>

                  <label
                    data-testid="layer-craft"
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border bg-[#2DD4BF]/10 border-[#2DD4BF]/30 text-[#FAFAFA] cursor-pointer hover:bg-[#2DD4BF]/20 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={layers.craft}
                      onChange={() => toggleLayer('craft')}
                      className="rounded accent-[#2DD4BF] w-3.5 h-3.5 cursor-pointer"
                    />
                    <IconFleet className="w-3.5 h-3.5 text-[#2DD4BF]" />
                    <span className="font-medium">{fleetProvenanceLabels.layerLabel}</span>
                    <span className="ml-0.5 px-1.5 py-0.2 rounded bg-[#2DD4BF]/20 text-[#2DD4BF] font-geist-mono text-[10px] font-semibold tabular-nums">
                      {combinedFleet.length}
                    </span>
                  </label>

                  <label
                    data-testid="layer-shelters"
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border bg-[#4ADE80]/10 border-[#4ADE80]/30 text-[#FAFAFA] cursor-pointer hover:bg-[#4ADE80]/20 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={layers.shelters}
                      onChange={() => toggleLayer('shelters')}
                      className="rounded accent-[#4ADE80] w-3.5 h-3.5 cursor-pointer"
                    />
                    <span className="font-medium">{shelterProvenanceLabels.layerLabel}</span>
                    <span className="ml-0.5 px-1.5 py-0.2 rounded bg-[#4ADE80]/20 text-[#4ADE80] font-geist-mono text-[10px] font-semibold tabular-nums">
                      {combinedShelters.length}
                    </span>
                  </label>

                  <label
                    data-testid="layer-routes"
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border bg-[#38BDF8]/10 border-[#38BDF8]/30 text-[#FAFAFA] cursor-pointer hover:bg-[#38BDF8]/20 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={layers.routes}
                      onChange={() => toggleLayer('routes')}
                      className="rounded accent-[#38BDF8] w-3.5 h-3.5 cursor-pointer"
                    />
                    <IconAssignments className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span className="font-medium">Routes</span>
                  </label>

                  <label
                    data-testid="layer-blockages"
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border bg-[#FB923C]/10 border-[#FB923C]/30 text-[#FAFAFA] cursor-pointer hover:bg-[#FB923C]/20 transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={layers.blockages}
                      onChange={() => toggleLayer('blockages')}
                      className="rounded accent-[#FB923C] w-3.5 h-3.5 cursor-pointer"
                    />
                    <IconHazard className="w-3.5 h-3.5 text-[#FB923C]" />
                    <span className="font-medium">Hazard Zones</span>
                    <span className="ml-0.5 px-1.5 py-0.2 rounded bg-[#FB923C]/20 text-[#FB923C] font-geist-mono text-[10px] font-semibold tabular-nums">
                      {STAGED_SECTOR_BLOCKED_ZONES.length}
                    </span>
                  </label>

                  <label
                    data-testid="layer-repair"
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border bg-[#1C1C1C] border-[#333333] text-[#FAFAFA] cursor-pointer hover:bg-[#232323] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={layers.repairOverlay}
                      onChange={() => toggleLayer('repairOverlay')}
                      className="rounded accent-[#A78BFA] w-3.5 h-3.5 cursor-pointer"
                    />
                    <span className="font-medium">Repair Overlay</span>
                  </label>

                  <label
                    data-testid="layer-forecast"
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#1C1C1C] border border-[#2DD4BF]/30 text-[#FAFAFA] cursor-pointer hover:bg-[#232323] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={layers.floodForecast}
                      onChange={() => toggleLayer('floodForecast')}
                      className="rounded accent-[#2DD4BF] w-3.5 h-3.5 cursor-pointer"
                    />
                    <IconEvents className="w-3.5 h-3.5 text-[#2DD4BF]" />
                    <span className="font-medium">Flood Forecast</span>
                    {forecastContext && (
                      <span
                        className={`ml-0.5 px-1.5 py-0.2 rounded font-geist-mono text-[10px] font-semibold tabular-nums ${
                          forecastContext.freshness === 'UNAVAILABLE'
                            ? 'bg-[#232323] text-[#8A8A8A]'
                            : forecastContext.freshness === 'OFFLINE_FIXTURE'
                              ? 'bg-[#FBBF24]/20 text-[#FBBF24]'
                              : 'bg-[#2DD4BF]/20 text-[#2DD4BF]'
                        }`}
                      >
                        {forecastContext.freshness === 'UNAVAILABLE'
                          ? 'UNAVAILABLE'
                          : `${forecastContext.currentDischargeM3S} m³/s`}
                      </span>
                    )}
                  </label>
                </div>
              </div>
            )}

            {/* Flood Forecast Information Floating Card */}
            {effectiveLayers.floodForecast && (
              <div
                className="bg-[#141414]/95 backdrop-blur-md border border-[#2DD4BF]/40 p-3 rounded-xl shadow-2xl space-y-2 text-xs text-[#FAFAFA]"
                data-testid="forecast-info-card"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#262626] pb-1.5">
                  <div className="flex items-center gap-1.5">
                    <IconEvents className="w-4 h-4 text-[#2DD4BF]" />
                    <span className="font-semibold text-[#FAFAFA]">
                      Yamuna River Discharge Forecast
                    </span>
                  </div>
                  {forecastContext && (
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-geist-mono font-semibold border ${
                        forecastContext.freshness === 'OFFLINE_FIXTURE'
                          ? 'bg-[#FBBF24]/10 border-[#FBBF24]/30 text-[#FBBF24]'
                          : forecastContext.freshness === 'UNAVAILABLE'
                            ? 'bg-[#1C1C1C] border-[#333333] text-[#A3A3A3]'
                            : 'bg-[#2DD4BF]/10 border-[#2DD4BF]/30 text-[#2DD4BF]'
                      }`}
                    >
                      {forecastContext.freshness === 'OFFLINE_FIXTURE'
                        ? 'SIMULATED FORECAST — DEMO ONLY'
                        : `${forecastContext.riskCategory} · ${forecastContext.freshness}`}
                    </span>
                  )}
                </div>

                {forecastStatus === 'ERROR' ||
                (!forecastContext && forecastError) ||
                (forecastContext && forecastContext.freshness === 'UNAVAILABLE') ? (
                  <div className="text-[#FBBF24] text-[11px] bg-[#FBBF24]/10 border border-[#FBBF24]/30 p-2 rounded">
                    Forecast Unavailable: Upstream hydrological provider unreachable and no cached
                    data exists. Operational rescue map and routing remain fully interactive.
                  </div>
                ) : forecastContext ? (
                  <div className="space-y-1.5">
                    {forecastContext.freshness === 'OFFLINE_FIXTURE' && (
                      <div className="p-1.5 bg-[#FBBF24]/15 border border-[#FBBF24]/40 rounded text-[10px] text-[#FBBF24] font-semibold text-center uppercase tracking-wide">
                        DEMO ENVIRONMENT: Displaying synthetic offline fixture
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="bg-[#1C1C1C] p-2 rounded border border-[#262626]">
                        <div className="text-[10px] text-[#8A8A8A] uppercase font-geist-mono">
                          Current Discharge
                        </div>
                        <div className="text-sm font-semibold font-geist-mono text-[#2DD4BF] mt-0.5 tabular-nums">
                          {forecastContext.currentDischargeM3S} {forecastContext.variable.unit}
                        </div>
                      </div>
                      <div className="bg-[#1C1C1C] p-2 rounded border border-[#262626]">
                        <div className="text-[10px] text-[#8A8A8A] uppercase font-geist-mono">
                          7-Day Peak Forecast
                        </div>
                        <div className="text-sm font-semibold font-geist-mono text-[#FBBF24] mt-0.5 tabular-nums">
                          {forecastContext.peakForecastM3S} {forecastContext.variable.unit}
                        </div>
                      </div>
                    </div>

                    <div className="text-[10.5px] text-[#8A8A8A] font-geist-mono tabular-nums">
                      Cell: Lat {forecastContext.region.stationLat.toFixed(3)}°N, Lng{' '}
                      {forecastContext.region.stationLng.toFixed(3)}°E · Issued:{' '}
                      {forecastContext.issuedAt.split('T')[0]}
                    </div>

                    <div className="text-[9.5px] text-[#8A8A8A] italic border-t border-[#262626] pt-1 leading-tight">
                      <span className="font-semibold text-[#A3A3A3]">Model Indicator:</span>{' '}
                      {forecastContext.attribution}. {forecastContext.disclaimer}
                    </div>
                  </div>
                ) : (
                  <div className="text-[#8A8A8A] text-[11px]">Loading hydrological context...</div>
                )}
              </div>
            )}

            {/* Repair Route Overlay: Empty State Notice */}
            {effectiveLayers.repairOverlay && repairAssignments.length === 0 && (
              <div
                className={`p-3 rounded-xl flex items-center gap-3 text-xs ${hudCardClass} border-[#38BDF8]/30`}
                data-testid="repair-empty-state-notice"
              >
                <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/10 border border-[#38BDF8]/30 flex items-center justify-center shrink-0">
                  <IconAssignments className="w-4 h-4 text-[#38BDF8]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold font-geist-mono text-[11px] uppercase tracking-wider text-[#38BDF8]">
                      Repair Route Overlay
                    </span>
                    <span className="text-[10px] font-geist-mono px-1.5 py-0.2 rounded bg-[#1C1C1C] text-[#8A8A8A] border border-[#262626]">
                      0 Active
                    </span>
                  </div>
                  <p className="text-[#A3A3A3] text-xs mt-0.5">
                    No active repair routes. Repair assignments will appear here when available.
                  </p>
                </div>
              </div>
            )}

            {/* Repair Route Overlay: Route Information Panel */}
            {effectiveLayers.repairOverlay &&
              repairAssignments.length > 0 &&
              selectedRepairAssignment && (
                <div
                  className={`p-3.5 rounded-xl space-y-2.5 text-xs ${hudCardClass} border-[#38BDF8]/40 max-w-md w-full`}
                  data-testid="repair-route-panel"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#262626] pb-2">
                    <div className="flex items-center gap-2">
                      <IconAssignments className="w-4 h-4 text-[#38BDF8]" />
                      <div>
                        <span className="font-semibold font-geist-mono text-[12px] text-[#38BDF8]">
                          Repair Route Navigation
                        </span>
                        <div className="text-[10px] text-[#8A8A8A] font-geist-mono">
                          Plan: {selectedRepairAssignment.id}
                        </div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-geist-mono font-semibold bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/30">
                      {selectedRepairAssignment.status}
                    </span>
                  </div>

                  {repairAssignments.length > 1 && (
                    <div className="flex items-center gap-2">
                      <span className="font-geist-mono text-[10px] uppercase text-[#8A8A8A]">
                        Plan:
                      </span>
                      <select
                        value={selectedRepairAssignmentId}
                        onChange={(e) => setSelectedRepairAssignmentId(e.target.value)}
                        className="flex-1 rounded border px-2 py-1 text-xs font-medium bg-[#1C1C1C] border-[#262626] text-[#FAFAFA]"
                      >
                        {repairAssignments.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.id} ({a.routes?.length || 0} route(s))
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {(selectedRepairAssignment.routes?.length ?? 0) > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      <span className="font-geist-mono text-[10px] uppercase text-[#8A8A8A] shrink-0">
                        Route:
                      </span>
                      {selectedRepairAssignment.routes!.map((r, rIdx) => (
                        <button
                          key={`repair-tab-${r.resourceId}-${rIdx}`}
                          onClick={() => setActiveRepairRouteIndex(rIdx)}
                          className={`px-2 py-1 rounded text-xs font-geist-mono font-medium transition-all shrink-0 ${
                            rIdx === activeRepairRouteIndex
                              ? 'bg-[#FAFAFA] text-[#0A0A0A]'
                              : 'bg-[#1C1C1C] text-[#A3A3A3] hover:bg-[#232323] border border-[#262626]'
                          }`}
                        >
                          {r.resourceId} (#{rIdx + 1})
                        </button>
                      ))}
                    </div>
                  )}

                  {activeRepairRoute && activeRepairRouteMetrics && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#1C1C1C] border border-[#262626]">
                        <div>
                          <div className="text-[10px] text-[#8A8A8A] font-geist-mono uppercase">
                            Unit:{' '}
                            <span className="font-semibold text-[#38BDF8]">
                              {activeRepairRoute.resourceId}
                            </span>
                          </div>
                          <div className="font-geist-mono text-sm font-semibold text-[#FAFAFA] tabular-nums">
                            {formatDistanceKm(activeRepairRouteMetrics.distanceKm)} ·{' '}
                            {formatDurationMinutes(activeRepairRouteMetrics.durationMinutes)}
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-geist-mono px-2 py-0.5 rounded font-semibold uppercase bg-[#141414] text-[#38BDF8] border border-[#38BDF8]/30">
                            {routeMode === 'ROAD' ? 'OSRM Road' : 'Direct / Air'}
                          </span>
                          <div className="text-[10px] text-[#8A8A8A] font-geist-mono mt-0.5">
                            {activeRepairRoute.stops?.length ?? 0} Stops
                          </div>
                        </div>
                      </div>

                      {routeMode === 'ROAD' &&
                        activeRepairRouteMetrics.hasUnavailableRoadSegments && (
                          <div className="p-2 rounded-lg bg-[#FBBF24]/10 border border-[#FBBF24]/30 text-[#FBBF24] text-xs space-y-1">
                            <div className="font-semibold flex items-center gap-1.5">
                              <IconInfo className="w-3.5 h-3.5" />
                              <span>Road Route Geometry Unavailable</span>
                            </div>
                            <p className="text-[11px] leading-tight text-[#A3A3A3]">
                              OSRM road network routing could not calculate a valid road route for
                              this repair segment.
                            </p>
                            <button
                              onClick={() => setRouteMode('DIRECT')}
                              className="mt-1 px-2.5 py-1 rounded bg-[#FBBF24] hover:bg-[#FCD34D] text-[#0A0A0A] font-geist-mono text-[11px] font-semibold transition-colors"
                            >
                              Switch to Direct / Air Mode
                            </button>
                          </div>
                        )}

                      {activeRepairStops.length > 0 && (
                        <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                          <span className="font-geist-mono text-[10px] uppercase text-[#8A8A8A]">
                            Ordered Repair Sequence:
                          </span>
                          <div className="space-y-1">
                            {activeRepairStops.map((stop, sIdx) => (
                              <div
                                key={`stop-row-${sIdx}-${stop.targetId}`}
                                className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#1C1C1C] border border-[#262626] text-[11px]"
                              >
                                <div className="flex items-center gap-1.5 truncate">
                                  {stop.isStart ? (
                                    <span className="w-4 h-4 rounded-full bg-[#4ADE80] text-[#0A0A0A] font-geist-mono font-bold text-[9px] flex items-center justify-center shrink-0">
                                      A
                                    </span>
                                  ) : stop.isEnd ? (
                                    <span className="w-4 h-4 rounded-full bg-[#F87171] text-[#0A0A0A] font-geist-mono font-bold text-[9px] flex items-center justify-center shrink-0">
                                      B
                                    </span>
                                  ) : (
                                    <span className="w-4 h-4 rounded-full bg-[#38BDF8] text-[#0A0A0A] font-geist-mono font-bold text-[9px] flex items-center justify-center shrink-0">
                                      {stop.stopNumber}
                                    </span>
                                  )}
                                  <span className="font-geist-mono text-[#FAFAFA] truncate">
                                    {stop.label}
                                  </span>
                                </div>
                                {stop.estimatedArrivalMinutes !== undefined && (
                                  <span className="font-geist-mono text-[10px] text-[#8A8A8A] shrink-0 tabular-nums">
                                    ~{Math.round(stop.estimatedArrivalMinutes)} min
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

            {/* Filter Dropdowns, Assignment Plan Selector, Route Telemetry & Tile Theme */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className={`flex items-center ${hudCardClass} rounded-lg px-2.5 py-1 text-xs`}>
                <span className="mr-1.5 font-geist-mono text-[10px] uppercase text-[#8A8A8A]">
                  Urgency:
                </span>
                <select
                  value={urgencyFilter}
                  onChange={(e) => setUrgencyFilter(e.target.value as 'ALL' | UrgencyLevel)}
                  className="bg-transparent border-0 p-0 pr-4 text-xs font-medium text-[#FAFAFA] focus:ring-0 cursor-pointer"
                >
                  <option value="ALL" className="bg-[#141414] text-[#FAFAFA]">
                    All Urgencies ({requests.length})
                  </option>
                  <option value="CRITICAL" className="bg-[#141414] text-[#FAFAFA]">
                    Critical Only
                  </option>
                  <option value="HIGH" className="bg-[#141414] text-[#FAFAFA]">
                    High Only
                  </option>
                  <option value="MEDIUM" className="bg-[#141414] text-[#FAFAFA]">
                    Medium Only
                  </option>
                  <option value="LOW" className="bg-[#141414] text-[#FAFAFA]">
                    Low Only
                  </option>
                </select>
              </div>

              {assignments.length > 0 && (
                <div className={`flex items-center ${hudCardClass} rounded-lg px-2.5 py-1 text-xs`}>
                  <span className="mr-1.5 font-geist-mono text-[10px] uppercase text-[#8A8A8A]">
                    Plan:
                  </span>
                  <select
                    value={selectedAssignment?.id ?? selectedAssignmentId}
                    onChange={(e) => setSelectedAssignmentId(e.target.value)}
                    className="bg-transparent border-0 p-0 pr-4 text-xs font-medium text-[#FAFAFA] focus:ring-0 cursor-pointer max-w-[180px] truncate"
                  >
                    {assignments.map((a) => (
                      <option key={a.id} value={a.id} className="bg-[#141414] text-[#FAFAFA]">
                        {a.id} ({a.status})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div
                className={`flex items-center ${hudCardClass} rounded-lg px-2.5 py-1 text-xs`}
                data-testid="request-selector-container"
              >
                <span className="mr-1.5 font-geist-mono text-[10px] uppercase text-[#8A8A8A]">
                  Request:
                </span>
                <select
                  data-testid="request-selector"
                  value={selectedEntity?.type === 'incident' ? selectedEntity.item.id : ''}
                  onChange={(e) => {
                    const reqId = e.target.value;
                    if (!reqId) {
                      setSelectedEntity(null);
                    } else {
                      const req = requests.find((r) => r.id === reqId);
                      if (req) {
                        setSelectedEntity({ type: 'incident', item: req });
                      }
                    }
                  }}
                  className="bg-transparent border-0 p-0 pr-4 text-xs font-medium text-[#FAFAFA] focus:ring-0 cursor-pointer max-w-[190px] truncate"
                >
                  <option value="" className="bg-[#141414] text-[#FAFAFA]">
                    None (No route displayed)
                  </option>
                  {requests.map((r) => (
                    <option key={r.id} value={r.id} className="bg-[#141414] text-[#FAFAFA]">
                      {r.id} ({r.urgency} · {r.peopleCount} pax)
                    </option>
                  ))}
                </select>
              </div>

              <div
                className={`flex items-center ${hudCardClass} rounded-lg p-0.5 text-xs`}
                role="group"
                aria-label="Route Mode Selector"
              >
                <button
                  type="button"
                  data-testid="route-mode-road-btn"
                  onClick={() => handleSwitchToRoadMode()}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all flex items-center gap-1.5 ${
                    routeMode === 'ROAD'
                      ? 'bg-[#FAFAFA] text-[#0A0A0A]'
                      : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
                  }`}
                  title="Road Route Mode: Follows real OSRM road network geometry."
                >
                  <span>Road Route</span>
                </button>
                <button
                  type="button"
                  data-testid="route-mode-direct-btn"
                  onClick={() => setRouteMode('DIRECT')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all flex items-center gap-1.5 ${
                    routeMode === 'DIRECT'
                      ? 'bg-[#FAFAFA] text-[#0A0A0A]'
                      : 'text-[#A3A3A3] hover:text-[#FAFAFA]'
                  }`}
                  title="Direct / Air Mode: Shows straight-line transit vectors between stops."
                >
                  <span>Direct / Air</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setTileTheme((t) => (t === 'dark' ? 'standard' : 'dark'))}
                className={`flex items-center gap-1.5 ${hudCardClass} rounded-lg px-2.5 py-1 text-xs hover:bg-[#1C1C1C] text-[#A3A3A3] hover:text-[#FAFAFA] transition-colors`}
                title="Toggle OpenStreetMap Tile Theme"
              >
                <span className="font-geist-mono text-[10px] font-semibold">
                  {tileTheme === 'dark' ? 'DARK TACTICAL' : 'STANDARD OSM'}
                </span>
              </button>

              {selectedEntity?.type === 'incident' && activeRouteMetrics && (
                <div
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-geist-mono font-medium border bg-[#141414]/95 border-[#38BDF8]/40 text-[#38BDF8] shadow-xl tabular-nums"
                  data-testid="route-summary-badge"
                >
                  <span>
                    Route ({activeRouteForIncident?.resourceId}) ·{' '}
                    {formatDistanceKm(activeRouteMetrics.distanceKm)} ·{' '}
                    {formatDurationMinutes(activeRouteMetrics.durationMinutes)} ·{' '}
                    {getRouteSourceLabel(activeRouteMetrics.source, routeMode)}
                  </span>
                </div>
              )}
            </div>

            {routeMode === 'ROAD' && hasUnavailableRoadSegments && (
              <div
                data-testid="road-route-unavailable-banner"
                className="bg-[#141414]/95 border border-[#FBBF24]/40 text-[#FBBF24] rounded-xl p-3 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xl backdrop-blur-md max-w-xl"
              >
                <div className="flex items-start sm:items-center gap-2">
                  <IconInfo className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
                  <p className="font-medium leading-snug text-[#FAFAFA]">
                    Road route unavailable. OSRM could not calculate a valid road route for this
                    segment. Switch to Direct / Air mode to view a straight-line estimate.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="switch-to-direct-air-btn"
                  onClick={() => setRouteMode('DIRECT')}
                  className="px-3 py-1.5 bg-[#FBBF24] hover:bg-[#FCD34D] text-[#0A0A0A] font-semibold rounded-lg text-xs transition-colors whitespace-nowrap flex items-center gap-1 shrink-0 self-end sm:self-center"
                >
                  <span>Switch to Direct / Air Route</span>
                  <IconChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {routeMode === 'DIRECT' && (
              <div
                data-testid="direct-air-active-banner"
                className="bg-[#141414]/95 border border-[#38BDF8]/40 text-[#FAFAFA] rounded-xl p-2.5 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-xl backdrop-blur-md max-w-xl"
              >
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[10px] tracking-wider uppercase px-1.5 py-0.5 rounded bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30 shrink-0 font-geist-mono">
                    DIRECT / AIR MODE
                  </span>
                  <span className="text-[#A3A3A3]">
                    Direct / Air-style straight-line transit vectors shown. Connecting route stops
                    via straight-line geographic estimates.
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="switch-to-road-route-btn"
                  onClick={() => handleSwitchToRoadMode()}
                  className="px-3 py-1 bg-[#FAFAFA] hover:bg-[#E5E5E5] text-[#0A0A0A] font-semibold rounded-lg text-xs transition-colors whitespace-nowrap shrink-0 self-end sm:self-center"
                >
                  Switch to Road Route
                </button>
              </div>
            )}
          </div>

          {/* Top Center Dynamic Route Geometry Banner */}
          <div className="absolute top-3 right-16 z-20 pointer-events-none max-w-sm hidden xl:block">
            <div className={`${hudCardClass} px-3 py-1.5 rounded-xl flex items-center gap-2`}>
              <IconInfo className="w-3.5 h-3.5 text-[#2DD4BF] shrink-0" />
              <p className="text-[11px] leading-tight text-[#A3A3A3]">
                <strong className="font-semibold text-[#FAFAFA]">
                  {routeMode === 'DIRECT'
                    ? 'Direct / Air-style transit vectors shown.'
                    : activeRouteMetrics?.source === 'OSRM' ||
                        (routeSummary.routeCount > 0 && routeSummary.overallSource === 'OSRM')
                      ? 'OSRM road-following routes active.'
                      : routeSummary.routeCount > 0 && routeSummary.overallSource === 'MIXED'
                        ? 'Mixed road + straight-line routes shown.'
                        : 'Straight-line transit vectors shown.'}
                </strong>{' '}
                {routeMode === 'DIRECT'
                  ? 'Connecting stops via direct straight-line geographic vectors (no road navigation).'
                  : activeRouteMetrics?.source === 'OSRM' ||
                      (routeSummary.routeCount > 0 && routeSummary.overallSource === 'OSRM')
                    ? 'Road vehicles follow OpenStreetMap streets; watercraft and air units stay straight-line.'
                    : routeSummary.overallSource === 'STRAIGHT_LINE'
                      ? 'Watercraft/air legs and routes without OSRM coverage use straight-line estimates.'
                      : 'Road vehicles follow OpenStreetMap streets; watercraft and air units stay straight-line.'}
              </p>
            </div>
          </div>

          {/* Top-Right Dedicated Point-to-Point Route Planner (Positioned with clear separation from zoom tools and legend) */}
          <div
            className="absolute top-3 right-14 z-30 w-80 sm:w-80 xl:w-96 max-w-[calc(100vw-5rem)] pointer-events-auto"
            data-testid="route-planner-container"
          >
            <PointToPointRoutePlanner
              startingPoints={startingPoints}
              destinationPoints={destinationPoints}
              startPointId={p2pStartId}
              destPointId={p2pDestId}
              onSelectStartPoint={handleSelectP2pStart}
              onSelectDestPoint={handleSelectP2pDest}
              onSwapPoints={handleSwapP2pPoints}
              onShowRoute={handleShowP2pRoute}
              onClearRoute={handleClearP2pRoute}
              activeRoute={activeP2pRoute}
              isLoading={isCalculatingP2p}
              error={p2pError}
              routeMode={routeMode}
              onSwitchRouteMode={handleSwitchP2pRouteMode}
              isLight={isOperatorLight}
            />
          </div>

          {/* Top Right Floating Navigation Tools */}
          <div className="absolute top-3 right-3 z-20 flex flex-col gap-2">
            <div className={`${hudCardClass} rounded-xl flex flex-col p-1 gap-1`}>
              <button
                type="button"
                onClick={() => triggerAction('zoom-in')}
                className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-[#1C1C1C] text-[#FAFAFA]"
                title="Zoom In"
                aria-label="Zoom In"
              >
                <IconPlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => triggerAction('zoom-out')}
                className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-[#1C1C1C] text-[#FAFAFA] font-geist-mono text-base"
                title="Zoom Out"
                aria-label="Zoom Out"
              >
                −
              </button>
              <div className="h-px my-0.5 bg-[#262626]" />
              <button
                type="button"
                onClick={() => triggerAction('center-critical')}
                className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-[#1C1C1C] text-[#F87171] font-geist-mono text-xs font-bold"
                title="Center on Critical Incident"
                aria-label="Center on Critical Incident"
              >
                +C
              </button>
              <button
                type="button"
                onClick={() => triggerAction('fit')}
                className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-[#1C1C1C] text-[#2DD4BF] font-geist-mono text-[10px] font-bold"
                title="Fit to All Visible Markers"
                aria-label="Fit to All Visible Markers"
              >
                FIT
              </button>
            </div>

            <div
              className={`w-9 h-9 rounded-full ${hudCardClass} flex items-center justify-center self-center font-geist-mono text-[10px] font-bold`}
              title="North Up"
            >
              <span className="text-[#F87171]">N</span>
            </div>
          </div>

          {/* Floating Map Legend (Bottom-Left) */}
          <div className="absolute bottom-6 left-3 z-20 hidden sm:block">
            <div className={`${hudCardClass} p-2.5 rounded-xl space-y-1.5 text-[11px]`}>
              <div className="text-[10px] font-geist-mono uppercase text-[#8A8A8A] mb-1">
                Map &amp; Route Key
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-1 rounded bg-[#1a73e8] inline-block" />
                <span>Road Route (OSRM)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-1.5 rounded-full bg-[#38BDF8] inline-block" />
                <span className="text-[#38BDF8]">Repair Route</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-0 border-t-2 border-dashed border-[#2DD4BF] inline-block" />
                <span>Straight-Line (Boat/Air/Fallback)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#F87171] animate-pulse" />
                <span>Critical Distress (DB: REAL / SIMULATED)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#FB923C]" />
                <span>High Urgency Incident (DB)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#FBBF24]" />
                <span>Moderate / Low Incident (DB)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-[#2DD4BF]" />
                <span data-testid="legend-fleet-label">{fleetProvenanceLabels.legendLabel}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-[#4ADE80]" />
                <span data-testid="legend-shelter-label">
                  {shelterProvenanceLabels.legendLabel}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded border border-dashed border-[#F87171] bg-[#F87171]/20 inline-block" />
                <span>Reference Hazard Zone [SIMULATED]</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-[#2DD4BF]/40 border border-[#2DD4BF]" />
                <span>River Discharge Station (Context)</span>
              </div>
            </div>
          </div>

          {/* REAL LEAFLET MAP WRAPPER */}
          <LeafletMapWrapper
            requests={requests}
            stagedFleet={combinedFleet}
            stagedShelters={combinedShelters}
            selectedAssignment={selectedAssignment}
            selectedRepairAssignment={selectedRepairAssignment}
            activeRepairRouteIndex={activeRepairRouteIndex}
            onSelectRepairRoute={setActiveRepairRouteIndex}
            blockedZones={STAGED_SECTOR_BLOCKED_ZONES}
            forecastContext={forecastContext}
            layers={effectiveLayers}
            urgencyFilter={urgencyFilter}
            selectedEntity={selectedEntity}
            onSelectEntity={setSelectedEntity}
            selectedResourceId={selectedResourceId}
            onSelectResource={setSelectedResourceId}
            tileTheme={tileTheme}
            actionTrigger={actionTrigger}
            routeMode={routeMode}
            onSwitchRouteMode={setRouteMode}
            resourceTypeMap={resourceTypeMap}
            pointToPointRoute={activeP2pRoute}
            onSelectPointForPlanner={handleSelectPointForPlanner}
          />
        </div>

        {/* SELECTED ENTITY DETAIL INSPECTOR PANEL */}
        <aside
          className={`w-full lg:w-96 bg-[#141414] border-l border-[#262626] shadow-2xl z-20 flex flex-col justify-between overflow-y-auto transition-transform duration-300 ${
            selectedEntity
              ? 'translate-y-0 lg:translate-x-0'
              : 'translate-y-full lg:translate-x-full'
          } fixed lg:static bottom-0 right-0 max-h-[85vh] lg:max-h-full`}
        >
          <MapInspectorDrawer
            selectedEntity={selectedEntity}
            onClose={() => setSelectedEntity(null)}
            selectedResourceId={selectedResourceId}
            onSelectResource={setSelectedResourceId}
            assignedRoute={activeRouteForIncident}
            assignedResourceName={assignedResourceName}
            assignedResourceType={assignedResourceType}
            routeMetrics={activeRouteMetrics}
            routeMode={routeMode}
            onPlanAssignment={handlePlanAssignment}
            isPlanningAssignment={isPlanningAssignment}
            planningError={
              planningError &&
              selectedEntity?.item &&
              'id' in selectedEntity.item &&
              planningError.requestId === selectedEntity.item.id
                ? planningError
                : null
            }
            hasPlannedRoute={hasPlannedRoute}
          />
        </aside>
      </div>
    </div>
  );
}

export default function OperatorMapPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0A0A0A] flex items-center justify-center text-[#8A8A8A] font-geist-mono text-xs">
          Loading Operations GIS Canvas...
        </div>
      }
    >
      <OperatorMapContent />
    </Suspense>
  );
}
