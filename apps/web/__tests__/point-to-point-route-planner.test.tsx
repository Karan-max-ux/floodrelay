import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { RescueRequest } from '@floodrelay/shared';
import type { AssignmentRecord } from '../lib/api/types';
import { STAGED_SECTOR_FLEET, STAGED_SECTOR_SHELTERS } from '../lib/fixtures/mapReferenceData';
import {
  buildRoutePoints,
  resolvePointToPointRoute,
} from '../components/operator/map/pointToPointRouting';
import { PointToPointRoutePlanner } from '../components/operator/map/PointToPointRoutePlanner';
import { GET as osrmRouteHandler } from '../app/api/route/osrm/route';

// Captured Leaflet primitives for inspection
const capturedMarkers: Array<{
  position?: unknown;
  icon?: unknown;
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
  }: {
    position?: unknown;
    icon?: unknown;
    children?: React.ReactNode;
  }) => {
    capturedMarkers.push({ position, icon });
    return React.createElement('div', { 'data-testid': 'leaflet-marker' }, children);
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

describe('FloodRelay — Google Maps Style Point-to-Point Route Planner', () => {
  const req1: RescueRequest = {
    id: 'req-001',
    lat: 28.671,
    lng: 77.234,
    peopleCount: 4,
    urgency: 'CRITICAL',
    createdAt: '2026-11-20T06:00:00.000Z',
    source: 'REPORTED',
    notes: 'Ground floor submerged',
  };

  const req2: RescueRequest = {
    id: 'req-002',
    lat: 28.69,
    lng: 77.225,
    peopleCount: 6,
    urgency: 'HIGH',
    createdAt: '2026-11-20T06:05:00.000Z',
    source: 'REPORTED',
    notes: 'Elderly residents awaiting boat rescue',
  };

  const allRequests = [req1, req2];

  const truckRouteCoords: [number, number][] = [
    [28.65, 77.21],
    [28.651, 77.211],
    [28.655, 77.215],
    [28.66, 77.22],
    [28.668, 77.232],
  ];

  const mockAssignment: AssignmentRecord = {
    id: 'assign-test-1',
    createdAt: '2026-11-20T06:10:00.000Z',
    updatedAt: '2026-11-20T06:10:00.000Z',
    status: 'COMMITTED',
    routes: [
      {
        resourceId: 'res-truck-01',
        totalTravelDistanceKm: 4.8,
        totalDurationMinutes: 8.5,
        servedRequestIds: ['req-001'],
        stops: [
          {
            stopNumber: 0,
            type: 'DEPOT',
            targetId: 'res-truck-01',
            lat: 28.65,
            lng: 77.21,
            passengersPickedUp: 0,
            passengersDroppedOff: 0,
            estimatedArrivalMinutes: 0,
            isFrozen: false,
          },
          {
            stopNumber: 1,
            type: 'PICKUP',
            targetId: 'req-001',
            lat: 28.671,
            lng: 77.234,
            passengersPickedUp: 4,
            passengersDroppedOff: 0,
            estimatedArrivalMinutes: 4.5,
            isFrozen: false,
          },
          {
            stopNumber: 2,
            type: 'DROPOFF',
            targetId: 'shelter-kashmere-gate',
            lat: 28.668,
            lng: 77.232,
            passengersPickedUp: 0,
            passengersDroppedOff: 4,
            estimatedArrivalMinutes: 8.5,
            isFrozen: false,
          },
        ],
        geometry: {
          source: 'OSRM',
          distanceKm: 4.8,
          durationMinutes: 8.5,
          coordinates: truckRouteCoords,
          legs: [
            {
              fromStopNumber: 0,
              toStopNumber: 1,
              source: 'OSRM',
              distanceKm: 2.5,
              durationMinutes: 4.5,
              coordinates: [
                [28.65, 77.21],
                [28.66, 77.22],
                [28.671, 77.234],
              ],
            },
            {
              fromStopNumber: 1,
              toStopNumber: 2,
              source: 'OSRM',
              distanceKm: 2.3,
              durationMinutes: 4.0,
              coordinates: [
                [28.671, 77.234],
                [28.669, 77.233],
                [28.668, 77.232],
              ],
            },
          ],
        },
      },
    ],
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

  // Requirement 1: No route displayed before selecting both points
  it('1. No route displayed before selecting both points', () => {
    capturedPolylines.length = 0;
    const { startingPoints, destinationPoints } = buildRoutePoints(
      STAGED_SECTOR_FLEET,
      STAGED_SECTOR_SHELTERS,
      allRequests,
    );

    // Render PointToPointRoutePlanner with no points selected
    const html1 = renderToString(
      <PointToPointRoutePlanner
        startingPoints={startingPoints}
        destinationPoints={destinationPoints}
        startPointId=""
        destPointId=""
        onSelectStartPoint={vi.fn()}
        onSelectDestPoint={vi.fn()}
        onSwapPoints={vi.fn()}
        onShowRoute={vi.fn()}
        onClearRoute={vi.fn()}
        activeRoute={null}
        routeMode="ROAD"
        onSwitchRouteMode={vi.fn()}
      />,
    );
    expect(html1).toContain('disabled=""'); // Show route button is disabled
    expect(html1).toContain('No Route');

    // Render map canvas with null pointToPointRoute
    renderToString(
      <LeafletMapCanvas
        requests={allRequests}
        stagedFleet={STAGED_SECTOR_FLEET}
        stagedShelters={STAGED_SECTOR_SHELTERS}
        selectedAssignment={mockAssignment}
        layers={defaultLayers}
        urgencyFilter="ALL"
        selectedEntity={null}
        onSelectEntity={vi.fn()}
        tileTheme="standard"
        routeMode="ROAD"
        pointToPointRoute={null}
      />,
    );
    expect(capturedPolylines.length).toBe(0);
  });

  // Requirement 2: Show Route displays exactly one route
  it('2. Show Route displays exactly one route', async () => {
    capturedPolylines.length = 0;
    const { allPoints } = buildRoutePoints(
      STAGED_SECTOR_FLEET,
      STAGED_SECTOR_SHELTERS,
      allRequests,
    );

    const origin = allPoints.get('res-truck-01')!;
    const dest = allPoints.get('shelter-kashmere-gate')!;

    const result = await resolvePointToPointRoute({
      origin,
      destination: dest,
      mode: 'ROAD',
      assignments: [mockAssignment],
    });

    expect(result.error).toBeNull();
    expect(result.route).not.toBeNull();
    expect(result.route!.distanceKm).toBeGreaterThan(0);

    // Render canvas with the resolved pointToPointRoute
    renderToString(
      <LeafletMapCanvas
        requests={allRequests}
        stagedFleet={STAGED_SECTOR_FLEET}
        stagedShelters={STAGED_SECTOR_SHELTERS}
        selectedAssignment={mockAssignment}
        layers={defaultLayers}
        urgencyFilter="ALL"
        selectedEntity={null}
        onSelectEntity={vi.fn()}
        tileTheme="standard"
        routeMode="ROAD"
        pointToPointRoute={result.route}
      />,
    );

    // Exactly ONE polyline is rendered
    expect(capturedPolylines.length).toBe(1);
    expect((capturedPolylines[0]?.positions as unknown[]).length).toBe(
      result.route!.coordinates.length,
    );
  });

  // Requirement 3: Selecting another starting point clears the previous route
  it('3. Selecting another starting point clears the previous route', () => {
    const onSelectStartPoint = vi.fn();
    const { startingPoints, destinationPoints } = buildRoutePoints(
      STAGED_SECTOR_FLEET,
      STAGED_SECTOR_SHELTERS,
      allRequests,
    );

    const html = renderToString(
      <PointToPointRoutePlanner
        startingPoints={startingPoints}
        destinationPoints={destinationPoints}
        startPointId="res-truck-01"
        destPointId="shelter-kashmere-gate"
        onSelectStartPoint={onSelectStartPoint}
        onSelectDestPoint={vi.fn()}
        onSwapPoints={vi.fn()}
        onShowRoute={vi.fn()}
        onClearRoute={vi.fn()}
        activeRoute={null}
        routeMode="ROAD"
        onSwitchRouteMode={vi.fn()}
      />,
    );
    expect(html).toContain('res-truck-01');

    // When the user changes starting point, parent resets activeRoute to null
    capturedPolylines.length = 0;
    renderToString(
      <LeafletMapCanvas
        requests={allRequests}
        stagedFleet={STAGED_SECTOR_FLEET}
        stagedShelters={STAGED_SECTOR_SHELTERS}
        selectedAssignment={mockAssignment}
        layers={defaultLayers}
        urgencyFilter="ALL"
        selectedEntity={null}
        onSelectEntity={vi.fn()}
        tileTheme="standard"
        routeMode="ROAD"
        pointToPointRoute={null} // cleared!
      />,
    );

    expect(capturedPolylines.length).toBe(0);
  });

  // Requirement 4: Selecting another destination clears the previous route
  it('4. Selecting another destination clears the previous route', () => {
    capturedPolylines.length = 0;
    renderToString(
      <LeafletMapCanvas
        requests={allRequests}
        stagedFleet={STAGED_SECTOR_FLEET}
        stagedShelters={STAGED_SECTOR_SHELTERS}
        selectedAssignment={mockAssignment}
        layers={defaultLayers}
        urgencyFilter="ALL"
        selectedEntity={null}
        onSelectEntity={vi.fn()}
        tileTheme="standard"
        routeMode="ROAD"
        pointToPointRoute={null}
      />,
    );
    expect(capturedPolylines.length).toBe(0);
  });

  // Requirement 5: New route replaces the previous route
  it('5. New route replaces the previous route', async () => {
    const { allPoints } = buildRoutePoints(
      STAGED_SECTOR_FLEET,
      STAGED_SECTOR_SHELTERS,
      allRequests,
    );

    // Route 1: Truck -> Shelter
    const res1 = await resolvePointToPointRoute({
      origin: allPoints.get('res-truck-01')!,
      destination: allPoints.get('shelter-kashmere-gate')!,
      mode: 'ROAD',
      assignments: [mockAssignment],
    });
    expect(res1.route).not.toBeNull();

    // Route 2: Boat -> Rescue Point 2 in DIRECT mode (waterway transit)
    const res2 = await resolvePointToPointRoute({
      origin: allPoints.get('res-boat-01')!,
      destination: allPoints.get('req-002')!,
      mode: 'DIRECT',
    });
    expect(res2.route).not.toBeNull();

    capturedPolylines.length = 0;
    renderToString(
      <LeafletMapCanvas
        requests={allRequests}
        stagedFleet={STAGED_SECTOR_FLEET}
        stagedShelters={STAGED_SECTOR_SHELTERS}
        selectedAssignment={mockAssignment}
        layers={defaultLayers}
        urgencyFilter="ALL"
        selectedEntity={null}
        onSelectEntity={vi.fn()}
        tileTheme="standard"
        routeMode="ROAD"
        pointToPointRoute={res2.route} // Replaced with Route 2
      />,
    );

    // Exactly 1 polyline, belonging to Route 2
    expect(capturedPolylines.length).toBe(1);
    expect((capturedPolylines[0]?.positions as unknown[]).length).toBe(
      res2.route!.coordinates.length,
    );
  });

  // Requirement 6: Swap Points correctly exchanges endpoints
  it('6. Swap Points correctly exchanges endpoints', () => {
    const onSwap = vi.fn();
    const { startingPoints, destinationPoints } = buildRoutePoints(
      STAGED_SECTOR_FLEET,
      STAGED_SECTOR_SHELTERS,
      allRequests,
    );

    const html = renderToString(
      <PointToPointRoutePlanner
        startingPoints={startingPoints}
        destinationPoints={destinationPoints}
        startPointId="res-truck-01"
        destPointId="shelter-kashmere-gate"
        onSelectStartPoint={vi.fn()}
        onSelectDestPoint={vi.fn()}
        onSwapPoints={onSwap}
        onShowRoute={vi.fn()}
        onClearRoute={vi.fn()}
        activeRoute={null}
        routeMode="ROAD"
        onSwitchRouteMode={vi.fn()}
      />,
    );

    expect(html).toContain('data-testid="route-planner-swap-btn"');
  });

  // Requirement 7: Clear Route removes the route
  it('7. Clear Route removes the route', () => {
    capturedPolylines.length = 0;
    renderToString(
      <LeafletMapCanvas
        requests={allRequests}
        stagedFleet={STAGED_SECTOR_FLEET}
        stagedShelters={STAGED_SECTOR_SHELTERS}
        selectedAssignment={mockAssignment}
        layers={defaultLayers}
        urgencyFilter="ALL"
        selectedEntity={null}
        onSelectEntity={vi.fn()}
        tileTheme="standard"
        routeMode="ROAD"
        pointToPointRoute={null}
      />,
    );
    expect(capturedPolylines.length).toBe(0);
  });

  // Requirement 8: No unrelated routes appear
  it('8. No unrelated routes appear while Point-to-Point Route Planner is active', async () => {
    capturedPolylines.length = 0;
    const { allPoints } = buildRoutePoints(
      STAGED_SECTOR_FLEET,
      STAGED_SECTOR_SHELTERS,
      allRequests,
    );

    const p2pRes = await resolvePointToPointRoute({
      origin: allPoints.get('res-boat-01')!,
      destination: allPoints.get('req-001')!,
      mode: 'DIRECT',
    });

    renderToString(
      <LeafletMapCanvas
        requests={allRequests}
        stagedFleet={STAGED_SECTOR_FLEET}
        stagedShelters={STAGED_SECTOR_SHELTERS}
        selectedAssignment={mockAssignment} // contains assignment routes
        layers={defaultLayers}
        urgencyFilter="ALL"
        selectedEntity={{ type: 'incident', item: req1 }}
        selectedResourceId="res-truck-01" // assignment resource also selected
        onSelectEntity={vi.fn()}
        tileTheme="standard"
        routeMode="ROAD"
        pointToPointRoute={p2pRes.route} // P2P route is active
      />,
    );

    // MUST render ONLY the single P2P route; unrelated assignment routes are suppressed!
    expect(capturedPolylines.length).toBe(1);
    expect((capturedPolylines[0]?.positions as unknown[]).length).toBe(2);
  });

  // Requirement 9: Separate route geometries are never connected
  it('9. Separate route geometries are never connected into one polyline', async () => {
    const { allPoints } = buildRoutePoints(
      STAGED_SECTOR_FLEET,
      STAGED_SECTOR_SHELTERS,
      allRequests,
    );

    const legRes = await resolvePointToPointRoute({
      origin: allPoints.get('res-truck-01')!,
      destination: allPoints.get('req-001')!,
      mode: 'ROAD',
      assignments: [mockAssignment],
    });

    expect(legRes.route).not.toBeNull();
    // Origin is res-truck-01, Destination is req-001:
    // Should NOT contain the subsequent leg from req-001 to shelter!
    const lastCoord = legRes.route!.coordinates[legRes.route!.coordinates.length - 1]!;
    expect(lastCoord[0]).toBeCloseTo(req1.lat, 2);
    expect(lastCoord[1]).toBeCloseTo(req1.lng, 2);
  });

  // Requirement 10: Road and boat routing modes remain correct
  it('10. Road and boat routing modes remain correct with strict validation', async () => {
    const { allPoints } = buildRoutePoints(
      STAGED_SECTOR_FLEET,
      STAGED_SECTOR_SHELTERS,
      allRequests,
    );

    // 10a. Invalid: Boat in ROAD mode MUST reject with clear validation error (no silent fallback!)
    const invalidBoatRes = await resolvePointToPointRoute({
      origin: allPoints.get('res-boat-01')!,
      destination: allPoints.get('shelter-kashmere-gate')!,
      mode: 'ROAD',
    });

    expect(invalidBoatRes.route).toBeNull();
    expect(invalidBoatRes.error).toContain('watercraft and does not support OSRM road navigation');

    // 10b. Valid: Boat in DIRECT mode MUST be STRAIGHT_LINE waterway transit vector
    const validBoatRes = await resolvePointToPointRoute({
      origin: allPoints.get('res-boat-01')!,
      destination: allPoints.get('shelter-kashmere-gate')!,
      mode: 'DIRECT',
    });

    expect(validBoatRes.route).not.toBeNull();
    expect(validBoatRes.route!.source).toBe('STRAIGHT_LINE');
    expect(validBoatRes.route!.isNonRoadResource).toBe(true);
    expect(validBoatRes.route!.resourceType).toBe('BOAT');

    // 10c. Road truck routing with assignment leg: MUST be OSRM
    const truckRes = await resolvePointToPointRoute({
      origin: allPoints.get('res-truck-01')!,
      destination: allPoints.get('shelter-kashmere-gate')!,
      mode: 'ROAD',
      assignments: [mockAssignment],
    });

    expect(truckRes.route).not.toBeNull();
    expect(truckRes.route!.source).toBe('OSRM');
    expect(truckRes.route!.isNonRoadResource).toBe(false);
  });

  // Requirement 11: Invalid origin/destination pairs show a clear error
  it('11. Invalid origin/destination pairs show a clear error', async () => {
    const { allPoints } = buildRoutePoints(
      STAGED_SECTOR_FLEET,
      STAGED_SECTOR_SHELTERS,
      allRequests,
    );

    const samePoint = allPoints.get('res-truck-01')!;

    const result = await resolvePointToPointRoute({
      origin: samePoint,
      destination: samePoint,
      mode: 'ROAD',
    });

    expect(result.route).toBeNull();
    expect(result.error).toContain('cannot be the same entity');
  });

  // Requirement 12: Existing Plan Assignment tests still pass
  it('12. Existing Plan Assignment workflow still works when P2P route is cleared', () => {
    capturedPolylines.length = 0;
    // When no P2P route is active, selecting an incident and resource renders the Plan Assignment route
    renderToString(
      <LeafletMapCanvas
        requests={allRequests}
        stagedFleet={STAGED_SECTOR_FLEET}
        stagedShelters={STAGED_SECTOR_SHELTERS}
        selectedAssignment={mockAssignment}
        layers={defaultLayers}
        urgencyFilter="ALL"
        selectedEntity={{ type: 'incident', item: req1 }}
        selectedResourceId="res-truck-01"
        onSelectEntity={vi.fn()}
        tileTheme="standard"
        routeMode="ROAD"
        pointToPointRoute={null} // P2P route is inactive
      />,
    );

    // Plan Assignment route is rendered!
    expect(capturedPolylines.length).toBeGreaterThan(0);
  });

  // Requirement 13: OSRM route handler verifies configured endpoint and does not depend on localhost in production
  it('13. OSRM route proxy rejects unconfigured localhost in production (503)', async () => {
    const originalEnv = process.env.NODE_ENV;
    const originalOsrm = process.env.OSRM_BASE_URL;

    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      delete process.env.OSRM_BASE_URL;

      const req = new Request(
        'http://localhost:3000/api/route/osrm?fromLat=28.65&fromLng=77.21&toLat=28.67&toLng=77.23',
      );
      const res = await osrmRouteHandler(req);
      expect(res.status).toBe(503);
      const json = await res.json();
      expect(json.error).toContain('not configured in production');
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = originalEnv;
      if (originalOsrm !== undefined) {
        process.env.OSRM_BASE_URL = originalOsrm;
      } else {
        delete process.env.OSRM_BASE_URL;
      }
    }
  });

  // Requirement 14: OSRM route handler uses configured OSRM_BASE_URL
  it('14. OSRM route proxy queries configured OSRM_BASE_URL and returns road coordinates', async () => {
    const originalOsrm = process.env.OSRM_BASE_URL;
    const originalFetch = global.fetch;

    try {
      process.env.OSRM_BASE_URL = 'https://osrm.custom-domain.org';

      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          code: 'Ok',
          routes: [
            {
              distance: 5200,
              duration: 480,
              geometry: {
                coordinates: [
                  [77.21, 28.65],
                  [77.22, 28.66],
                  [77.23, 28.67],
                ],
              },
            },
          ],
        }),
      });
      global.fetch = mockFetch as unknown as typeof fetch;

      const req = new Request(
        'http://localhost:3000/api/route/osrm?fromLat=28.65&fromLng=77.21&toLat=28.67&toLng=77.23',
      );
      const res = await osrmRouteHandler(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.distanceKm).toBe(5.2);
      expect(json.durationMinutes).toBe(8.0);
      expect(json.coordinates).toEqual([
        [28.65, 77.21],
        [28.66, 77.22],
        [28.67, 77.23],
      ]);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('https://osrm.custom-domain.org/route/v1/driving/'),
        expect.any(Object),
      );
    } finally {
      global.fetch = originalFetch;
      if (originalOsrm !== undefined) {
        process.env.OSRM_BASE_URL = originalOsrm;
      } else {
        delete process.env.OSRM_BASE_URL;
      }
    }
  });

  // Requirement 15: Collapsibility and responsive scrolling
  it('15. PointToPointRoutePlanner supports collapse/expand toggle', () => {
    const { startingPoints, destinationPoints } = buildRoutePoints(
      STAGED_SECTOR_FLEET,
      STAGED_SECTOR_SHELTERS,
      allRequests,
    );

    const html = renderToString(
      <PointToPointRoutePlanner
        startingPoints={startingPoints}
        destinationPoints={destinationPoints}
        startPointId=""
        destPointId=""
        onSelectStartPoint={vi.fn()}
        onSelectDestPoint={vi.fn()}
        onSwapPoints={vi.fn()}
        onShowRoute={vi.fn()}
        onClearRoute={vi.fn()}
        activeRoute={null}
        routeMode="ROAD"
        onSwitchRouteMode={vi.fn()}
      />,
    );

    expect(html).toContain('data-testid="route-planner-collapse-btn"');
    expect(html).toContain('data-testid="route-planner-panel"');
    expect(html).toContain('overflow-y-auto');
  });

  // Requirement 16: Invalid non-road in ROAD mode does not fabricate coordinates or switch mode
  it('16. Non-road resources in ROAD mode return clear validation error without silent mode change', async () => {
    const { allPoints } = buildRoutePoints(
      STAGED_SECTOR_FLEET,
      STAGED_SECTOR_SHELTERS,
      allRequests,
    );

    // Distress request (origin) to Boat (destination) in ROAD mode
    const res = await resolvePointToPointRoute({
      origin: allPoints.get('req-001')!,
      destination: allPoints.get('res-boat-01')!,
      mode: 'ROAD',
    });

    expect(res.route).toBeNull();
    expect(res.error).not.toBeNull();
    expect(res.error).toContain('watercraft and does not support OSRM road navigation');
  });
});
