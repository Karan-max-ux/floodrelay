import { NextResponse } from 'next/server';

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const fromLat = searchParams.get('fromLat');
  const fromLng = searchParams.get('fromLng');
  const toLat = searchParams.get('toLat');
  const toLng = searchParams.get('toLng');

  if (!fromLat || !fromLng || !toLat || !toLng) {
    return NextResponse.json(
      { error: 'Missing coordinates (fromLat, fromLng, toLat, toLng are required)' },
      { status: 400 },
    );
  }

  const rawBaseUrl = process.env.OSRM_BASE_URL?.trim();
  const isProduction = process.env.NODE_ENV === 'production';

  // In production, do not depend on an unconfigured or fallback localhost address
  if (isProduction && !rawBaseUrl) {
    return NextResponse.json(
      { error: 'OSRM routing service is not configured in production environment.' },
      { status: 503 },
    );
  }

  const osrmBaseUrl = (rawBaseUrl || 'http://127.0.0.1:5000').replace(/\/$/, '');
  const profile = process.env.OSRM_PROFILE?.trim() || 'driving';
  const timeoutMs = Number(process.env.OSRM_TIMEOUT_MS) || 4000;

  const url = `${osrmBaseUrl}/route/v1/${profile}/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson&steps=false`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json({ error: `OSRM error status ${res.status}` }, { status: 502 });
    }

    const data = await res.json();
    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
      return NextResponse.json({ error: 'No route found by OSRM' }, { status: 404 });
    }

    const route = data.routes[0];
    // GeoJSON coordinates are [lng, lat], convert to Leaflet [lat, lng]
    const coordinates: [number, number][] = (route.geometry.coordinates || []).map(
      ([lng, lat]: [number, number]) => [lat, lng],
    );

    return NextResponse.json({
      success: true,
      coordinates,
      distanceKm: Number(((route.distance || 0) / 1000).toFixed(2)),
      durationMinutes: Number(((route.duration || 0) / 60).toFixed(1)),
      source: 'OSRM',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to reach OSRM server';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
