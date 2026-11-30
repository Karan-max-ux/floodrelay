'use client';

import React, { useState } from 'react';
import type { RouteMode } from './routeDisplay';
import type { PointToPointRoute, RoutePoint } from './pointToPointRouting';
import { formatDistanceKm, formatDurationMinutes } from './routeDisplay';

export interface PointToPointRoutePlannerProps {
  startingPoints: RoutePoint[];
  destinationPoints: RoutePoint[];
  startPointId: string;
  destPointId: string;
  onSelectStartPoint: (id: string) => void;
  onSelectDestPoint: (id: string) => void;
  onSwapPoints: () => void;
  onShowRoute: () => void;
  onClearRoute: () => void;
  activeRoute: PointToPointRoute | null;
  isLoading?: boolean;
  error?: string | null;
  routeMode: RouteMode;
  onSwitchRouteMode: (mode: RouteMode) => void;
  isLight?: boolean;
}

export function PointToPointRoutePlanner({
  startingPoints,
  destinationPoints,
  startPointId,
  destPointId,
  onSelectStartPoint,
  onSelectDestPoint,
  onSwapPoints,
  onShowRoute,
  onClearRoute,
  activeRoute,
  isLoading = false,
  error = null,
  routeMode,
  onSwitchRouteMode,
  isLight = true,
}: PointToPointRoutePlannerProps) {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  const cardClass = isLight
    ? 'bg-white/95 backdrop-blur-md border border-slate-200 text-slate-800 shadow-xl'
    : 'bg-slate-900/95 backdrop-blur-md border border-slate-700/80 text-slate-100 shadow-2xl';

  const isShowRouteDisabled =
    !startPointId || !destPointId || startPointId === destPointId || isLoading;

  const hasRouteOrPoints = Boolean(activeRoute || startPointId || destPointId);

  // Grouped options for cleaner operator UX
  const fleetStarting = startingPoints.filter((p) => p.category === 'RESOURCE');
  const incidentStarting = startingPoints.filter((p) => p.category === 'INCIDENT');
  const shelterStarting = startingPoints.filter((p) => p.category === 'SHELTER');

  const shelterDest = destinationPoints.filter((p) => p.category === 'SHELTER');
  const incidentDest = destinationPoints.filter((p) => p.category === 'INCIDENT');
  const fleetDest = destinationPoints.filter((p) => p.category === 'RESOURCE');

  return (
    <div
      data-testid="route-planner-panel"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className={`${cardClass} p-3 rounded-xl flex flex-col gap-2.5 text-xs transition-all duration-200 max-h-[calc(100vh-8rem)] overflow-y-auto shadow-2xl w-full`}
    >
      {/* Panel Header */}
      <div
        className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80 dark:border-slate-700/60 cursor-pointer select-none"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-1.5 font-bold font-mono text-[11px] uppercase tracking-wide text-blue-700 dark:text-blue-400">
          <span className="material-symbols-outlined text-[17px] text-blue-600 dark:text-blue-400">
            alt_route
          </span>
          <span>Point-to-Point Route Planner</span>
        </div>

        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {activeRoute ? (
            <span
              data-testid="route-planner-status-badge"
              className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700 flex items-center gap-1"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />1 Route
              Active
            </span>
          ) : (
            <span
              data-testid="route-planner-status-badge"
              className="px-1.5 py-0.5 rounded text-[10px] font-mono font-medium text-slate-500 dark:text-slate-400"
            >
              No Route
            </span>
          )}

          <button
            type="button"
            data-testid="route-planner-collapse-btn"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors"
            title={isExpanded ? 'Minimize Route Planner' : 'Expand Route Planner'}
          >
            <span className="material-symbols-outlined text-[16px]">
              {isExpanded ? 'expand_less' : 'expand_more'}
            </span>
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-2.5">
          {/* Origin & Destination Selectors with Swap Control */}
          <div className="space-y-1.5">
            {/* 1. Starting Point Input */}
            <div className="flex items-center gap-2">
              <span
                className="w-5 h-5 rounded-full bg-emerald-600 text-white font-mono font-bold text-[10px] flex items-center justify-center shrink-0 shadow-sm"
                title="Starting Point"
              >
                A
              </span>
              <div className="flex-1">
                <label htmlFor="route-planner-start-select" className="sr-only">
                  Starting Point
                </label>
                <select
                  id="route-planner-start-select"
                  data-testid="route-planner-start-select"
                  value={startPointId}
                  onChange={(e) => onSelectStartPoint(e.target.value)}
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none transition-colors ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900'
                      : 'bg-slate-800 border-slate-700 text-slate-100'
                  }`}
                >
                  <option value="">Select Starting Point...</option>
                  {fleetStarting.length > 0 && (
                    <optgroup label="Available Rescue Fleet">
                      {fleetStarting.map((f) => (
                        <option key={`start-fleet-${f.id}`} value={f.id}>
                          {f.name} ({f.resourceType || 'Vehicle'})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {incidentStarting.length > 0 && (
                    <optgroup label="Distress Incidents">
                      {incidentStarting.map((inc) => (
                        <option key={`start-inc-${inc.id}`} value={inc.id}>
                          {inc.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {shelterStarting.length > 0 && (
                    <optgroup label="Relief Camps & Shelters">
                      {shelterStarting.map((sh) => (
                        <option key={`start-sh-${sh.id}`} value={sh.id}>
                          {sh.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>

            {/* Swap Origin / Destination Button */}
            <div className="flex items-center justify-center -my-1">
              <button
                type="button"
                data-testid="route-planner-swap-btn"
                onClick={onSwapPoints}
                className={`p-1 rounded-full border shadow-sm transition-all flex items-center justify-center cursor-pointer ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 border-slate-300 text-slate-600'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-300'
                }`}
                title="Swap Starting Point and Destination"
              >
                <span className="material-symbols-outlined text-[15px]">swap_vert</span>
              </button>
            </div>

            {/* 2. Destination Input */}
            <div className="flex items-center gap-2">
              <span
                className="w-5 h-5 rounded-full bg-rose-600 text-white font-mono font-bold text-[10px] flex items-center justify-center shrink-0 shadow-sm"
                title="Destination"
              >
                B
              </span>
              <div className="flex-1">
                <label htmlFor="route-planner-dest-select" className="sr-only">
                  Destination
                </label>
                <select
                  id="route-planner-dest-select"
                  data-testid="route-planner-dest-select"
                  value={destPointId}
                  onChange={(e) => onSelectDestPoint(e.target.value)}
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none transition-colors ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 text-slate-900'
                      : 'bg-slate-800 border-slate-700 text-slate-100'
                  }`}
                >
                  <option value="">Select Destination...</option>
                  {shelterDest.length > 0 && (
                    <optgroup label="Relief Camps & Shelters">
                      {shelterDest.map((sh) => (
                        <option key={`dest-sh-${sh.id}`} value={sh.id}>
                          {sh.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {incidentDest.length > 0 && (
                    <optgroup label="Rescue Points (Incidents)">
                      {incidentDest.map((inc) => (
                        <option key={`dest-inc-${inc.id}`} value={inc.id}>
                          {inc.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {fleetDest.length > 0 && (
                    <optgroup label="Rescue Fleet">
                      {fleetDest.map((f) => (
                        <option key={`dest-fleet-${f.id}`} value={f.id}>
                          {f.name} ({f.resourceType || 'Vehicle'})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div
              data-testid="route-planner-error"
              className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700/60 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-1.5 animate-in fade-in"
            >
              <span className="material-symbols-outlined text-[15px] text-rose-600 shrink-0 mt-0.5">
                error
              </span>
              <p className="text-[11px] leading-snug">{error}</p>
            </div>
          )}

          {/* Route Mode Toggle */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-700/40 text-[11px]">
            <span className="font-mono text-slate-500 text-[10px] uppercase font-semibold">
              Mode:
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-testid="p2p-mode-road-btn"
                onClick={() => onSwitchRouteMode('ROAD')}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-all ${
                  routeMode === 'ROAD'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : isLight
                      ? 'bg-slate-100 text-slate-600 hover:text-slate-900'
                      : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                OSRM Road
              </button>
              <button
                type="button"
                data-testid="p2p-mode-direct-btn"
                onClick={() => onSwitchRouteMode('DIRECT')}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-all ${
                  routeMode === 'DIRECT'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : isLight
                      ? 'bg-slate-100 text-slate-600 hover:text-slate-900'
                      : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Direct / Air
              </button>
            </div>
          </div>

          {/* Action Buttons: Show Route & Clear Route */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="route-planner-submit-btn"
              disabled={isShowRouteDisabled}
              onClick={onShowRoute}
              className={`flex-1 py-1.5 px-3 rounded-lg font-semibold text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm ${
                isShowRouteDisabled
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed border border-slate-300 dark:border-slate-700'
                  : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white cursor-pointer shadow-blue-500/20'
              }`}
            >
              {isLoading ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Calculating Route...</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[16px]">directions</span>
                  <span>Show Route</span>
                </>
              )}
            </button>

            {hasRouteOrPoints && (
              <button
                type="button"
                data-testid="route-planner-clear-btn"
                onClick={onClearRoute}
                className={`py-1.5 px-2.5 rounded-lg font-medium text-xs border transition-colors cursor-pointer flex items-center gap-1 ${
                  isLight
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-600'
                }`}
                title="Clear current point-to-point route"
              >
                <span className="material-symbols-outlined text-[15px]">close</span>
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Active Route Telemetry & Details */}
          {activeRoute && (
            <div
              data-testid="route-planner-details"
              className="p-2.5 rounded-lg bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 space-y-1.5 animate-in fade-in"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase font-bold text-slate-500 dark:text-slate-400">
                  Active Mission Route
                </span>
                <span
                  className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-bold uppercase border ${
                    activeRoute.source === 'OSRM'
                      ? 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-900/60 dark:text-blue-200 dark:border-blue-700'
                      : 'bg-teal-100 text-teal-800 border-teal-300 dark:bg-teal-900/60 dark:text-teal-200 dark:border-teal-700'
                  }`}
                >
                  {activeRoute.source === 'OSRM'
                    ? 'OSRM Road Route'
                    : activeRoute.resourceType === 'BOAT'
                      ? 'Waterway Transit'
                      : activeRoute.resourceType === 'HELICOPTER'
                        ? 'Air Transit'
                        : 'Direct / Air'}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <div className="font-mono text-sm font-bold text-blue-900 dark:text-blue-100">
                  {formatDistanceKm(activeRoute.distanceKm)} •{' '}
                  {formatDurationMinutes(activeRoute.durationMinutes)}
                </div>
                <div className="text-[10px] font-mono text-slate-500">
                  {activeRoute.coordinates.length} coordinates
                </div>
              </div>

              {/* Waypoint Flow */}
              <div className="pt-1 border-t border-blue-200/60 dark:border-blue-800/40 space-y-1 text-[11px]">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 text-white font-mono font-bold text-[8px] flex items-center justify-center shrink-0">
                    A
                  </span>
                  <span className="font-medium truncate text-slate-800 dark:text-slate-200">
                    {activeRoute.origin.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 truncate">
                  <span className="w-3.5 h-3.5 rounded-full bg-rose-600 text-white font-mono font-bold text-[8px] flex items-center justify-center shrink-0">
                    B
                  </span>
                  <span className="font-medium truncate text-slate-800 dark:text-slate-200">
                    {activeRoute.destination.name}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
