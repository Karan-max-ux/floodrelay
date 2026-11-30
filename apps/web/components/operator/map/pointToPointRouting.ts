import type { RescueRequest, RouteGeometrySource } from '@floodrelay/shared';
import type { AssignmentRecord } from '@/lib/api/types';
import type { StagedAsset, StagedShelter } from './LeafletMapCanvas';
import {
  computeDirectDistanceKm,
  isNonRoadResource,
  isValidLatLngTuple,
  type RouteMode,
} from './routeDisplay';

export type RoutePointCategory = 'RESOURCE' | 'INCIDENT' | 'SHELTER';

export interface RoutePoint {
  id: string;
  name: string;
  category: RoutePointCategory;
  lat: number;
  lng: number;
  resourceType?: string;
  speedKmH?: number;
  urgency?: string;
  peopleCount?: number;
  depotName?: string;
}

export interface PointToPointRoute {
  id: string;
  origin: RoutePoint;
  destination: RoutePoint;
  coordinates: [number, number][];
  distanceKm: number;
  durationMinutes: number;
  source: RouteGeometrySource;
  isNonRoadResource: boolean;
  resourceName?: string;
  resourceType?: string;
  mode: RouteMode;
}

/**
 * Builds standard selectable RoutePoint objects from available fleet, shelters, and requests.
 */
export function buildRoutePoints(
  fleet: StagedAsset[],
  shelters: StagedShelter[],
  requests: RescueRequest[],
): {
  startingPoints: RoutePoint[];
  destinationPoints: RoutePoint[];
  allPoints: Map<string, RoutePoint>;
} {
  const allPoints = new Map<string, RoutePoint>();

  // 1. Fleet assets (Primary starting resources)
  const fleetPoints: RoutePoint[] = fleet.map((f) => {
    let cleanName = f.name;
    if (f.id === 'res_truck_ncr_1' || f.id === 'res-truck-01') {
      cleanName = 'Delhi Rescue Truck 1';
    } else if (f.id === 'res_boat_ncr_alpha' || f.id === 'res-boat-01') {
      cleanName = 'Delhi Rescue Boat Alpha';
    } else if (f.id === 'res_boat_in_ncr_live_1' || f.id === 'res-boat-02') {
      cleanName = 'Delhi Boat Live 1';
    } else if (f.id === 'res_heli_ncr_1') {
      cleanName = 'Delhi Air Evac 1';
    }

    const pt: RoutePoint = {
      id: f.id,
      name: cleanName,
      category: 'RESOURCE',
      lat: f.lat,
      lng: f.lng,
      resourceType: f.type,
      speedKmH: f.speedKmH,
      depotName: f.depotName,
    };
    allPoints.set(f.id, pt);
    return pt;
  });

  // 2. Shelters & Relief Camps (Primary destination points)
  const shelterPoints: RoutePoint[] = shelters.map((s) => {
    let cleanName = s.name;
    if (s.id === 'sh_in_ncr_live_1' || s.id === 'shelter-kashmere-gate') {
      cleanName = 'Delhi Camp Live 1 (Relief Shelter)';
    } else if (s.id === 'shelter-wazirabad') {
      cleanName = 'Wazirabad Community Relief Centre';
    }

    const pt: RoutePoint = {
      id: s.id,
      name: cleanName,
      category: 'SHELTER',
      lat: s.lat,
      lng: s.lng,
    };
    allPoints.set(s.id, pt);
    return pt;
  });

  // 3. Distress Requests (Rescue points)
  const requestPoints: RoutePoint[] = requests.map((r, idx) => {
    const rescuePointLabel = `Rescue Point ${idx + 1} (${r.id} • ${r.peopleCount} pax)`;
    const pt: RoutePoint = {
      id: r.id,
      name: rescuePointLabel,
      category: 'INCIDENT',
      lat: r.lat,
      lng: r.lng,
      urgency: r.urgency,
      peopleCount: r.peopleCount,
    };
    allPoints.set(r.id, pt);
    return pt;
  });

  // Starting Points list: fleet first, followed by requests and shelters
  const startingPoints = [...fleetPoints, ...requestPoints, ...shelterPoints];

  // Destination Points list: shelters and requests first, followed by fleet
  const destinationPoints = [...shelterPoints, ...requestPoints, ...fleetPoints];

  return { startingPoints, destinationPoints, allPoints };
}

export interface OsrmFetchResult {
  coordinates: [number, number][];
  distanceKm: number;
  durationMinutes: number;
}

/**
 * Fetches real OSRM road geometry via the Next.js API proxy route.
 */
export async function fetchLiveOsrmRoute(
  originCoord: [number, number],
  destCoord: [number, number],
): Promise<OsrmFetchResult | null> {
  const [fromLat, fromLng] = originCoord;
  const [toLat, toLng] = destCoord;

  const url = `/api/route/osrm?fromLat=${encodeURIComponent(fromLat)}&fromLng=${encodeURIComponent(
    fromLng,
  )}&toLat=${encodeURIComponent(toLat)}&toLng=${encodeURIComponent(toLng)}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.success || !Array.isArray(data.coordinates) || data.coordinates.length < 2) {
      return null;
    }
    return {
      coordinates: data.coordinates,
      distanceKm: data.distanceKm,
      durationMinutes: data.durationMinutes,
    };
  } catch {
    return null;
  }
}

/**
 * Checks existing assignments for a pre-calculated leg or sub-path connecting origin and destination.
 */
export function findExistingAssignmentLeg(
  origin: RoutePoint,
  destination: RoutePoint,
  assignments: AssignmentRecord[] = [],
  resourceId?: string,
): OsrmFetchResult | null {
  for (const assignment of assignments) {
    if (!assignment.routes) continue;
    for (const route of assignment.routes) {
      if (resourceId && route.resourceId.toLowerCase() !== resourceId.toLowerCase()) {
        continue;
      }
      const stops = route.stops || [];
      const geom = route.geometry;
      if (!geom) continue;

      // Case 1: Check multi-leg geometry
      if (geom.legs && geom.legs.length > 0) {
        let startStopNum: number | null = null;
        let endStopNum: number | null = null;

        for (const s of stops) {
          if (s.targetId === origin.id || (s.stopNumber === 0 && origin.category === 'RESOURCE')) {
            startStopNum = s.stopNumber;
          }
          if (
            s.targetId === destination.id ||
            (s.type === 'DROPOFF' && destination.category === 'SHELTER') ||
            (s.stopNumber === 0 && destination.category === 'RESOURCE')
          ) {
            endStopNum = s.stopNumber;
          }
        }

        if (startStopNum === null && origin.category === 'RESOURCE') {
          startStopNum = 0;
        }
        if (endStopNum === null && destination.category === 'RESOURCE') {
          endStopNum = 0;
        }

        if (startStopNum !== null && endStopNum !== null && startStopNum !== endStopNum) {
          const isForward = startStopNum < endStopNum;
          const minStop = Math.min(startStopNum, endStopNum);
          const maxStop = Math.max(startStopNum, endStopNum);

          const connectingLegs = geom.legs.filter(
            (l) => l.fromStopNumber >= minStop && l.toStopNumber <= maxStop,
          );

          if (connectingLegs.length > 0 && connectingLegs.every((l) => l.source === 'OSRM')) {
            const mergedCoords: [number, number][] = [];
            let totalDist = 0;
            let totalDur = 0;

            for (const leg of connectingLegs) {
              totalDist += leg.distanceKm || 0;
              totalDur += leg.durationMinutes || 0;
              const valid = (leg.coordinates || []).filter(isValidLatLngTuple);
              for (const pt of valid) {
                const prev = mergedCoords[mergedCoords.length - 1];
                if (!prev || prev[0] !== pt[0] || prev[1] !== pt[1]) {
                  mergedCoords.push([pt[0], pt[1]]);
                }
              }
            }

            if (mergedCoords.length >= 2) {
              if (!isForward) {
                mergedCoords.reverse();
              }
              return {
                coordinates: mergedCoords,
                distanceKm: Number(totalDist.toFixed(2)),
                durationMinutes: Number(totalDur.toFixed(1)),
              };
            }
          }
        }
      }

      // Case 2: Check full OSRM coordinates
      if (
        geom.source === 'OSRM' &&
        Array.isArray(geom.coordinates) &&
        geom.coordinates.length >= 2
      ) {
        const servesOrigin =
          origin.category === 'RESOURCE' ||
          route.stops?.some((s) => s.targetId === origin.id) ||
          route.servedRequestIds?.includes(origin.id);
        const servesDest =
          destination.category === 'RESOURCE' ||
          route.stops?.some((s) => s.targetId === destination.id) ||
          route.servedRequestIds?.includes(destination.id);

        if (servesOrigin && servesDest) {
          const valid = geom.coordinates.filter(isValidLatLngTuple);
          if (valid.length >= 2) {
            return {
              coordinates: valid,
              distanceKm: geom.distanceKm || route.totalTravelDistanceKm || 0,
              durationMinutes: geom.durationMinutes || route.totalDurationMinutes || 0,
            };
          }
        }
      }
    }
  }
  return null;
}

export interface ResolveRouteOptions {
  origin: RoutePoint;
  destination: RoutePoint;
  mode?: RouteMode;
  assignments?: AssignmentRecord[];
  resourceTypeMap?: Map<string, string>;
  osrmFetcher?: (from: [number, number], to: [number, number]) => Promise<OsrmFetchResult | null>;
}

export interface ResolveRouteResult {
  route: PointToPointRoute | null;
  error: string | null;
}

/**
 * Resolves exactly ONE point-to-point route connecting the selected origin and destination.
 *
 * Invariants:
 * - Replaces any previous route completely.
 * - Never returns more than one route.
 * - Never concatenates multiple route geometries into one polyline.
 * - Road vehicles follow OSRM road geometry in ROAD mode.
 * - Boats and helicopters preserve straight-line transit vectors.
 * - Clear error returned on invalid pairs or failed road routing.
 */
export async function resolvePointToPointRoute({
  origin,
  destination,
  mode = 'ROAD',
  assignments = [],
  resourceTypeMap,
  osrmFetcher = fetchLiveOsrmRoute,
}: ResolveRouteOptions): Promise<ResolveRouteResult> {
  // 1. Validation: Identical origin and destination
  if (origin.id === destination.id) {
    return {
      route: null,
      error: 'Starting point and destination cannot be the same entity.',
    };
  }

  // 2. Validation: Valid coordinates
  if (
    !Number.isFinite(origin.lat) ||
    !Number.isFinite(origin.lng) ||
    !Number.isFinite(destination.lat) ||
    !Number.isFinite(destination.lng)
  ) {
    return {
      route: null,
      error: 'Invalid coordinates for selected points.',
    };
  }

  // 3. Identify involved resource / vehicle
  const originIsResource = origin.category === 'RESOURCE';
  const destIsResource = destination.category === 'RESOURCE';

  const originType = originIsResource
    ? origin.resourceType ||
      resourceTypeMap?.get(origin.id) ||
      (origin.id.includes('boat') ? 'BOAT' : 'HIGH_WATER_VEHICLE')
    : undefined;
  const destType = destIsResource
    ? destination.resourceType ||
      resourceTypeMap?.get(destination.id) ||
      (destination.id.includes('boat') ? 'BOAT' : 'HIGH_WATER_VEHICLE')
    : undefined;

  const originIsNonRoad =
    originIsResource && isNonRoadResource(origin.id, originType, resourceTypeMap);
  const destIsNonRoad =
    destIsResource && isNonRoadResource(destination.id, destType, resourceTypeMap);
  const hasNonRoadResource = originIsNonRoad || destIsNonRoad;
  const nonRoadEntity = originIsNonRoad ? origin : destIsNonRoad ? destination : null;
  const nonRoadType = originIsNonRoad ? originType : destType;

  // The primary resource for identification and speed
  const primaryResource = originIsResource ? origin : destIsResource ? destination : null;
  const unitId = primaryResource?.id || 'res_truck_ncr_1';
  const unitName = primaryResource?.name || 'Delhi Rescue Vehicle';
  const unitType =
    originType || destType || (unitId.includes('boat') ? 'BOAT' : 'HIGH_WATER_VEHICLE');

  // 4. Case A: OSRM Road Mode (Strict Road Navigation)
  if (mode === 'ROAD') {
    // If a non-road watercraft or aircraft is selected in OSRM Road mode, do NOT silently fall back to straight line.
    // Instead, return a clear validation error advising the operator to switch to Direct / Air mode.
    if (hasNonRoadResource && nonRoadEntity) {
      const typeLabel = nonRoadType === 'BOAT' ? 'watercraft' : 'aircraft';
      return {
        route: null,
        error: `${nonRoadEntity.name} is a ${typeLabel} and does not support OSRM road navigation. Switch to Direct / Air mode to view waterway/air transit.`,
      };
    }

    // Step 1: Check existing assignment legs
    const cachedLeg = findExistingAssignmentLeg(origin, destination, assignments, unitId);
    if (cachedLeg && cachedLeg.coordinates.length >= 2) {
      const route: PointToPointRoute = {
        id: `p2p-${origin.id}-${destination.id}-cached`,
        origin,
        destination,
        coordinates: cachedLeg.coordinates,
        distanceKm: cachedLeg.distanceKm,
        durationMinutes: cachedLeg.durationMinutes,
        source: 'OSRM',
        isNonRoadResource: false,
        resourceName: unitName,
        resourceType: unitType,
        mode: 'ROAD',
      };
      return { route, error: null };
    }

    // Step 2: Fetch via OSRM service
    try {
      const osrmRes = await osrmFetcher(
        [origin.lat, origin.lng],
        [destination.lat, destination.lng],
      );

      if (osrmRes && osrmRes.coordinates.length >= 2) {
        const route: PointToPointRoute = {
          id: `p2p-${origin.id}-${destination.id}-osrm`,
          origin,
          destination,
          coordinates: osrmRes.coordinates,
          distanceKm: osrmRes.distanceKm,
          durationMinutes: osrmRes.durationMinutes,
          source: 'OSRM',
          isNonRoadResource: false,
          resourceName: unitName,
          resourceType: unitType,
          mode: 'ROAD',
        };
        return { route, error: null };
      }
    } catch {
      // fall through to error
    }

    // Step 3: Road routing failure policy: Return clear error; do NOT fabricate fake coordinates
    return {
      route: null,
      error:
        'Road route unavailable. OSRM could not calculate a valid road route for this pair. Switch to Direct / Air mode to view a straight-line estimate.',
    };
  }

  // 5. Case B: DIRECT / AIR mode
  // Generates straight-line transit geometry across waterways, airspace, or direct paths
  const distanceKm = computeDirectDistanceKm(
    [origin.lat, origin.lng],
    [destination.lat, destination.lng],
  );
  const speed =
    primaryResource?.speedKmH ||
    (hasNonRoadResource && nonRoadType === 'HELICOPTER'
      ? 80
      : hasNonRoadResource && nonRoadType === 'BOAT'
        ? 25
        : 35);
  const durationMinutes = distanceKm > 0 ? Number(((distanceKm / speed) * 60).toFixed(1)) : 0;

  const route: PointToPointRoute = {
    id: `p2p-${origin.id}-${destination.id}-direct`,
    origin,
    destination,
    coordinates: [
      [origin.lat, origin.lng],
      [destination.lat, destination.lng],
    ],
    distanceKm,
    durationMinutes,
    source: 'STRAIGHT_LINE',
    isNonRoadResource: hasNonRoadResource,
    resourceName: unitName,
    resourceType: unitType,
    mode: 'DIRECT',
  };

  return { route, error: null };
}
