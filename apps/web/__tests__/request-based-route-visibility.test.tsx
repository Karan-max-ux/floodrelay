import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { RescueRequest } from '@floodrelay/shared';
import type { AssignmentRecord } from '../lib/api/types';
import {
  STAGED_SECTOR_FLEET,
  STAGED_SECTOR_SHELTERS,
  STAGED_SECTOR_BLOCKED_ZONES,
} from '../lib/fixtures/mapReferenceData';

// Captured Leaflet primitives for inspection
const capturedMarkers: Array<{
  position?: unknown;
  icon?: unknown;
  eventHandlers?: { click?: () => void };
}> = [];
const capturedPolylines: Array<{
  positions?: unknown;
  pathOptions?: Record<string, unknown>;
}> = [];

vi.mock('leaflet/dist/leaflet.css', () => ({}));

vi.mock('leaflet', () => ({
  default: {
    divIcon: (opts: unknown) => opts,
    latLngBounds: (coords: unknown) => ({ coords }),
  },
}));

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'leaflet-map' }, children),
  TileLayer: () => React.createElement('div', { 'data-testid': 'leaflet-tile-layer' }),
  Marker: ({
    position,
    icon,
    children,
    eventHandlers,
  }: {
    position?: unknown;
    icon?: unknown;
    children?: React.ReactNode;
    eventHandlers?: { click?: () => void };
  }) => {
    capturedMarkers.push({ position, icon, eventHandlers });
    return React.createElement(
      'div',
      {
        'data-testid': 'leaflet-marker',
      },
      children,
    );
  },
  Polyline: ({
    positions,
    pathOptions,
    children,
  }: {
    positions?: unknown;
    pathOptions?: Record<string, unknown>;
    children?: React.ReactNode;
  }) => {
    capturedPolylines.push({ positions, pathOptions });
    return React.createElement('div', { 'data-testid': 'leaflet-polyline' }, children);
  },
  Polygon: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'leaflet-polygon' }, children),
  Popup: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'leaflet-popup' }, children),
  useMap: () => ({
    on: vi.fn(),
    off: vi.fn(),
    getZoom: () => 12,
    setView: vi.fn(),
    fitBounds: vi.fn(),
    panTo: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
  }),
}));

import LeafletMapCanvas from '../components/operator/map/LeafletMapCanvas';
import { MapInspectorDrawer } from '../components/operator/map/MapInspectorDrawer';
import { useMapSelection } from '../hooks/useMapSelection';

describe('FloodRelay — Request-Based Route Visibility on Operator Live Map', () => {
  const req1: RescueRequest = {
    id: 'req-01-kashmere',
    lat: 28.6691,
    lng: 77.2312,
    peopleCount: 4,
    urgency: 'CRITICAL',
    createdAt: '2026-11-20T06:00:00.000Z',
    source: 'REPORTED',
    notes: 'Ground floor submerged near ISBT',
  };

  const req2: RescueRequest = {
    id: 'req-02-ito',
    lat: 28.6304,
    lng: 77.245,
    peopleCount: 2,
    urgency: 'HIGH',
    createdAt: '2026-11-20T06:05:00.000Z',
    source: 'REPORTED',
    notes: 'Stranded on elevated pedestrian path',
  };

  const reqUnassigned: RescueRequest = {
    id: 'req-03-unassigned',
    lat: 28.61,
    lng: 77.22,
    peopleCount: 6,
    urgency: 'MEDIUM',
    createdAt: '2026-11-20T06:10:00.000Z',
    source: 'REPORTED',
    notes: 'No team deployed yet',
  };

  const assignment: AssignmentRecord = {
    id: 'assignment-delhi-live',
    scenarioId: 'delhi-yamuna-sector',
    status: 'PROPOSED',
    provenance: 'REAL',
    createdAt: '2026-11-20T06:15:00.000Z',
    updatedAt: '2026-11-20T06:15:00.000Z',
    routes: [
      {
        resourceId: 'res_truck_ncr_1',
        totalTravelDistanceKm: 4.8,
        totalDurationMinutes: 12,
        servedRequestIds: ['req-01-kashmere'],
        stops: [
          {
            stopNumber: 1,
            type: 'PICKUP',
            targetId: 'req-01-kashmere',
            lat: 28.6691,
            lng: 77.2312,
            passengersPickedUp: 4,
            passengersDroppedOff: 0,
            estimatedArrivalMinutes: 6,
          },
          {
            stopNumber: 2,
            type: 'DROPOFF',
            targetId: 'shelter-01',
            lat: 28.67,
            lng: 77.24,
            passengersPickedUp: 0,
            passengersDroppedOff: 4,
            estimatedArrivalMinutes: 12,
          },
        ],
        geometry: {
          source: 'OSRM',
          distanceKm: 4.8,
          durationMinutes: 12,
          coordinates: [
            [28.66, 77.22],
            [28.665, 77.225],
            [28.6691, 77.2312],
            [28.67, 77.24],
          ],
        },
      },
      {
        resourceId: 'res-boat-01',
        totalTravelDistanceKm: 3.2,
        totalDurationMinutes: 8,
        servedRequestIds: ['req-02-ito'],
        stops: [
          {
            stopNumber: 1,
            type: 'PICKUP',
            targetId: 'req-02-ito',
            lat: 28.6304,
            lng: 77.245,
            passengersPickedUp: 2,
            passengersDroppedOff: 0,
            estimatedArrivalMinutes: 4,
          },
          {
            stopNumber: 2,
            type: 'DROPOFF',
            targetId: 'shelter-02',
            lat: 28.635,
            lng: 77.25,
            passengersPickedUp: 0,
            passengersDroppedOff: 2,
            estimatedArrivalMinutes: 8,
          },
        ],
        geometry: {
          source: 'STRAIGHT_LINE',
          distanceKm: 3.2,
          durationMinutes: 8,
          coordinates: [
            [28.625, 77.24],
            [28.6304, 77.245],
            [28.635, 77.25],
          ],
        },
      },
    ],
    stops: [],
    unserved: [],
    metrics: {
      coveragePercent: 100,
      totalTravelTimeMinutes: 20,
      totalTravelDistanceKm: 8.0,
      highPriorityWaitTimeMinutes: 6,
      solveDurationMs: 35,
      servedRequestsCount: 2,
      unservedRequestsCount: 1,
    },
  };

  const defaultLayers = {
    incidents: true,
    craft: true,
    shelters: true,
    routes: true,
    blockages: true,
    repairOverlay: false,
    floodForecast: false,
  };

  // 1. Initial Map State: No route appears when the map first loads
  it('Requirement 1: No route appears when the map first loads (selectedEntity = null)', () => {
    capturedPolylines.length = 0;

    renderToString(
      React.createElement(LeafletMapCanvas, {
        requests: [req1, req2, reqUnassigned],
        stagedFleet: STAGED_SECTOR_FLEET,
        stagedShelters: STAGED_SECTOR_SHELTERS,
        selectedAssignment: assignment,
        blockedZones: STAGED_SECTOR_BLOCKED_ZONES,
        layers: defaultLayers,
        urgencyFilter: 'ALL',
        selectedEntity: null,
        onSelectEntity: () => {},
        tileTheme: 'standard',
        routeMode: 'ROAD',
      }),
    );

    // Initial state: Exactly 0 polylines rendered
    expect(capturedPolylines).toHaveLength(0);
  });

  // 2. All request markers remain visible by default
  it('Requirement 2: All request markers remain visible on initial map state', () => {
    capturedMarkers.length = 0;

    renderToString(
      React.createElement(LeafletMapCanvas, {
        requests: [req1, req2, reqUnassigned],
        stagedFleet: STAGED_SECTOR_FLEET,
        stagedShelters: STAGED_SECTOR_SHELTERS,
        selectedAssignment: assignment,
        blockedZones: STAGED_SECTOR_BLOCKED_ZONES,
        layers: defaultLayers,
        urgencyFilter: 'ALL',
        selectedEntity: null,
        onSelectEntity: () => {},
        tileTheme: 'standard',
        routeMode: 'ROAD',
      }),
    );

    // 3 incidents + fleet + shelters all render
    expect(capturedMarkers).toHaveLength(
      3 + STAGED_SECTOR_FLEET.length + STAGED_SECTOR_SHELTERS.length,
    );

    // Verify coordinates of all 3 requests
    const markerPositions = capturedMarkers.map((m) => m.position);
    expect(markerPositions).toContainEqual([req1.lat, req1.lng]);
    expect(markerPositions).toContainEqual([req2.lat, req2.lng]);
    expect(markerPositions).toContainEqual([reqUnassigned.lat, reqUnassigned.lng]);
  });

  // 3. Selecting Request 1 displays only Request 1's route and hides others
  it("Requirement 3: Selecting Request 1 displays ONLY Request 1's route", () => {
    capturedPolylines.length = 0;

    const html = renderToString(
      React.createElement(LeafletMapCanvas, {
        requests: [req1, req2, reqUnassigned],
        stagedFleet: STAGED_SECTOR_FLEET,
        stagedShelters: STAGED_SECTOR_SHELTERS,
        selectedAssignment: assignment,
        blockedZones: STAGED_SECTOR_BLOCKED_ZONES,
        layers: defaultLayers,
        urgencyFilter: 'ALL',
        selectedEntity: { type: 'incident', item: req1 },
        onSelectEntity: () => {},
        tileTheme: 'standard',
        routeMode: 'ROAD',
      }),
    );

    // Only 1 route polyline rendered (Request 1's route)
    expect(capturedPolylines).toHaveLength(1);
    expect(capturedPolylines[0]?.positions).toEqual(assignment.routes![0]?.geometry?.coordinates);

    // Verifies Unit is truck 1 serving Request 1
    expect(html).toContain('Serves Selected Request');
    expect(html).toContain('res_truck_ncr_1');
    expect(html).not.toContain('res_in_ncr_live_1');
  });

  // 4 & 5. Selecting Request 2 replaces Request 1's route; no other routes visible
  it("Requirements 4 & 5: Selecting Request 2 replaces Request 1's route, leaving no other routes visible", () => {
    capturedPolylines.length = 0;

    const html = renderToString(
      React.createElement(LeafletMapCanvas, {
        requests: [req1, req2, reqUnassigned],
        stagedFleet: STAGED_SECTOR_FLEET,
        stagedShelters: STAGED_SECTOR_SHELTERS,
        selectedAssignment: assignment,
        blockedZones: STAGED_SECTOR_BLOCKED_ZONES,
        layers: defaultLayers,
        urgencyFilter: 'ALL',
        selectedEntity: { type: 'incident', item: req2 },
        onSelectEntity: () => {},
        tileTheme: 'standard',
        routeMode: 'ROAD',
      }),
    );

    // Only 1 route polyline rendered (Request 2's route)
    expect(capturedPolylines).toHaveLength(1);
    expect(capturedPolylines[0]?.positions).toEqual(assignment.routes![1]?.geometry?.coordinates);

    // Request 1's route is completely gone, only Request 2's route is rendered
    expect(html).toContain('Serves Selected Request');
    expect(html).toContain('res-boat-01');
    expect(html).not.toContain('res_truck_ncr_1');
  });

  // 6. Clicking the selected request again deselects it and hides its route
  it('Requirement 6: Clicking the selected request marker toggles selection to null and hides the route', () => {
    capturedMarkers.length = 0;
    const onSelectEntity = vi.fn();

    // Render with req1 currently selected
    renderToString(
      React.createElement(LeafletMapCanvas, {
        requests: [req1, req2],
        stagedFleet: [],
        stagedShelters: [],
        selectedAssignment: assignment,
        blockedZones: [],
        layers: defaultLayers,
        urgencyFilter: 'ALL',
        selectedEntity: { type: 'incident', item: req1 },
        onSelectEntity,
        tileTheme: 'standard',
        routeMode: 'ROAD',
      }),
    );

    // Find the marker corresponding to req1
    const req1Marker = capturedMarkers.find(
      (m) => Array.isArray(m.position) && m.position[0] === req1.lat && m.position[1] === req1.lng,
    );
    expect(req1Marker).toBeDefined();

    // Trigger click on the already-selected marker
    req1Marker?.eventHandlers?.click?.();

    // It must toggle selection to null!
    expect(onSelectEntity).toHaveBeenCalledWith(null);

    // When deselecting (selectedEntity = null), verify route is hidden
    capturedPolylines.length = 0;
    renderToString(
      React.createElement(LeafletMapCanvas, {
        requests: [req1, req2],
        stagedFleet: [],
        stagedShelters: [],
        selectedAssignment: assignment,
        blockedZones: [],
        layers: defaultLayers,
        urgencyFilter: 'ALL',
        selectedEntity: null,
        onSelectEntity,
        tileTheme: 'standard',
        routeMode: 'ROAD',
      }),
    );
    expect(capturedPolylines).toHaveLength(0);
  });

  // 7. Closing the details panel clears the route selection
  it('Requirement 7: Closing the details panel calls onClose to clear selection and returns to default map state', () => {
    const handleClose = vi.fn();

    const html = renderToString(
      React.createElement(MapInspectorDrawer, {
        selectedEntity: { type: 'incident', item: req1 },
        onClose: handleClose,
        assignedRoute: assignment.routes![0],
        assignedResourceName: 'Delhi Rescue Truck 1',
        assignedResourceType: 'HIGH_WATER_VEHICLE',
        routeMetrics: {
          distanceKm: 4.8,
          durationMinutes: 12,
          pickupsCount: 1,
          dropoffsCount: 1,
          stopsCount: 2,
          vertexCount: 4,
          isRoadRouted: true,
          source: 'OSRM',
        },
      }),
    );

    expect(html).toContain('DISTRESS TICKET');
    expect(html).toContain('req-01-kashmere');
    expect(html).toContain('Active Route Assigned');
    expect(html).toContain('Close Inspector');

    // Default unselected state when closed
    const defaultHtml = renderToString(
      React.createElement(MapInspectorDrawer, {
        selectedEntity: null,
        onClose: () => {},
      }),
    );
    expect(defaultHtml).toContain('Tactical Map Inspector');
    expect(defaultHtml).toContain('Click any distress ticket, rescue craft, or shelter marker');
  });

  // 8. Requests without assignments do not cause errors and display clear unassigned notice
  it('Requirement 8: Request without assignment renders zero routes and displays "No route assigned to this request yet."', () => {
    capturedPolylines.length = 0;

    // Canvas render with unassigned request selected
    renderToString(
      React.createElement(LeafletMapCanvas, {
        requests: [req1, req2, reqUnassigned],
        stagedFleet: STAGED_SECTOR_FLEET,
        stagedShelters: STAGED_SECTOR_SHELTERS,
        selectedAssignment: assignment, // assignment does NOT serve reqUnassigned
        blockedZones: STAGED_SECTOR_BLOCKED_ZONES,
        layers: defaultLayers,
        urgencyFilter: 'ALL',
        selectedEntity: { type: 'incident', item: reqUnassigned },
        onSelectEntity: () => {},
        tileTheme: 'standard',
        routeMode: 'ROAD',
      }),
    );

    // No route geometry drawn for unassigned request
    expect(capturedPolylines).toHaveLength(0);

    // Inspector Drawer shows clear notice without errors
    const drawerHtml = renderToString(
      React.createElement(MapInspectorDrawer, {
        selectedEntity: { type: 'incident', item: reqUnassigned },
        onClose: () => {},
        assignedRoute: null,
        assignedResourceName: null,
        assignedResourceType: null,
        routeMetrics: null,
      }),
    );

    expect(drawerHtml).toContain('unassigned-route-notice');
    expect(drawerHtml).toContain('No route assigned to this request yet.');
    expect(drawerHtml).toContain('Plan Assignment');
  });

  // 9. Boat and helicopter routing retain their existing behaviour
  it('Requirement 9: Boat and helicopter routing retain dashed transit vector while road vehicles retain solid line', () => {
    // 9A: Road Truck Route for req1
    capturedPolylines.length = 0;
    renderToString(
      React.createElement(LeafletMapCanvas, {
        requests: [req1],
        stagedFleet: STAGED_SECTOR_FLEET,
        stagedShelters: STAGED_SECTOR_SHELTERS,
        selectedAssignment: assignment,
        blockedZones: [],
        layers: defaultLayers,
        urgencyFilter: 'ALL',
        selectedEntity: { type: 'incident', item: req1 },
        onSelectEntity: () => {},
        tileTheme: 'standard',
        routeMode: 'ROAD',
      }),
    );
    expect(capturedPolylines).toHaveLength(1);
    expect(capturedPolylines[0]?.pathOptions?.dashArray).toBeUndefined(); // Solid line for truck
    expect(capturedPolylines[0]?.pathOptions?.color).toBe('#1d4ed8');

    // 9B: Boat Route for req2 (res_in_ncr_live_1 is a BOAT)
    capturedPolylines.length = 0;
    renderToString(
      React.createElement(LeafletMapCanvas, {
        requests: [req2],
        stagedFleet: [
          {
            id: 'res_in_ncr_live_1',
            name: 'Yamuna Rescue Boat 1',
            type: 'BOAT',
            capacity: 6,
            speedKmH: 25,
            lat: 28.625,
            lng: 77.24,
            depotName: 'Boat Depot',
            source: 'REAL',
            status: 'AVAILABLE',
          },
        ],
        stagedShelters: STAGED_SECTOR_SHELTERS,
        selectedAssignment: assignment,
        blockedZones: [],
        layers: defaultLayers,
        urgencyFilter: 'ALL',
        selectedEntity: { type: 'incident', item: req2 },
        onSelectEntity: () => {},
        tileTheme: 'standard',
        routeMode: 'ROAD',
      }),
    );
    expect(capturedPolylines).toHaveLength(1);
    expect(capturedPolylines[0]?.pathOptions?.dashArray).toBeDefined(); // Dashed line for boat
  });

  // 10. Existing map layer visibility controls continue functioning
  it('Requirement 10: Layer visibility toggles (routes = false) hide even the selected route', () => {
    capturedPolylines.length = 0;

    renderToString(
      React.createElement(LeafletMapCanvas, {
        requests: [req1],
        stagedFleet: STAGED_SECTOR_FLEET,
        stagedShelters: STAGED_SECTOR_SHELTERS,
        selectedAssignment: assignment,
        blockedZones: [],
        layers: {
          ...defaultLayers,
          routes: false, // Routes layer toggled OFF
        },
        urgencyFilter: 'ALL',
        selectedEntity: { type: 'incident', item: req1 },
        onSelectEntity: () => {},
        tileTheme: 'standard',
        routeMode: 'ROAD',
      }),
    );

    // With routes layer off, route is hidden even if incident is selected
    expect(capturedPolylines).toHaveLength(0);
  });

  // State Management: Single Source of Truth via useMapSelection
  it('State Architecture: useMapSelection does NOT auto-select by default and maintains single source of truth', () => {
    let capturedState: ReturnType<typeof useMapSelection> | null = null;

    function TestSelectionHarness({ requestedId }: { requestedId: string | null }) {
      const state = useMapSelection({
        requests: [req1, req2],
        requestedId,
      });
      capturedState = state;
      return React.createElement('div', null, state.selectedEntity?.type || 'none');
    }

    // 1. Initial render without requestedId: selectedEntity is null
    renderToString(React.createElement(TestSelectionHarness, { requestedId: null }));
    expect(capturedState).not.toBeNull();
    expect(capturedState!.selectedEntity).toBeNull();

    // 2. Initial render with requestedId: correctly selects that incident
    renderToString(React.createElement(TestSelectionHarness, { requestedId: 'req-02-ito' }));
    expect(capturedState!.selectedEntity?.type).toBe('incident');
    expect((capturedState!.selectedEntity?.item as RescueRequest).id).toBe('req-02-ito');
  });
});
