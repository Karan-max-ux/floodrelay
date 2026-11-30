'use client';

import React, { useState } from 'react';
import type { HazardLevel } from '@floodrelay/shared';
import { apiClient } from '@/lib/api/client';
import { useOperatorAuth } from '@/lib/auth/OperatorAuthContext';
import { hasPermission } from '@/lib/auth/permissions';
import { IconClose, IconHazard, IconInfo } from './OperatorIcons';

export interface RoadBlockageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onZoneCreated?: () => void;
}

export function RoadBlockageModal({ isOpen, onClose, onZoneCreated }: RoadBlockageModalProps) {
  const { operator } = useOperatorAuth();
  const canManageBlockedZones = hasPermission(operator, 'MANAGE_BLOCKED_ZONES');

  const [name, setName] = useState<string>('');
  const [severity, setSeverity] = useState<HazardLevel>('BLOCKED');
  const [centerLat, setCenterLat] = useState<string>('');
  const [centerLng, setCenterLng] = useState<string>('');
  const [radiusKm, setRadiusKm] = useState<string>('0.5');
  const [reason, setReason] = useState<string>('');
  const [confirmed, setConfirmed] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  const parsedLat = parseFloat(centerLat);
  const parsedLng = parseFloat(centerLng);
  const parsedRad = parseFloat(radiusKm);

  const isLatValid = !isNaN(parsedLat) && parsedLat >= -90 && parsedLat <= 90;
  const isLngValid = !isNaN(parsedLng) && parsedLng >= -180 && parsedLng <= 180;
  const isRadValid = !isNaN(parsedRad) && parsedRad >= 0.05 && parsedRad <= 20;

  const isFormValid =
    name.trim().length > 0 &&
    isLatValid &&
    isLngValid &&
    isRadValid &&
    confirmed &&
    canManageBlockedZones;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageBlockedZones) return;

    if (!isLatValid) {
      setError('Latitude must be a valid number between -90 and 90 degrees.');
      return;
    }
    if (!isLngValid) {
      setError('Longitude must be a valid number between -180 and 180 degrees.');
      return;
    }
    if (!isRadValid) {
      setError('Buffer radius must be between 0.05 km (50m) and 20 km.');
      return;
    }
    if (!confirmed) {
      setError('Please check the confirmation box to verify this road blockage.');
      return;
    }

    const lat = parsedLat;
    const lng = parsedLng;
    const rad = parsedRad;

    const dLat = rad / 111.0;
    const dLng = rad / (111.0 * Math.cos((lat * Math.PI) / 180));
    const polygon = [
      { lat: Number((lat + dLat).toFixed(6)), lng: Number((lng - dLng).toFixed(6)) },
      { lat: Number((lat + dLat).toFixed(6)), lng: Number((lng + dLng).toFixed(6)) },
      { lat: Number((lat - dLat).toFixed(6)), lng: Number((lng + dLng).toFixed(6)) },
      { lat: Number((lat - dLat).toFixed(6)), lng: Number((lng - dLng).toFixed(6)) },
      { lat: Number((lat + dLat).toFixed(6)), lng: Number((lng - dLng).toFixed(6)) },
    ];

    setIsSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const result = await apiClient.createRoadZone({
        name: name.trim() || `Hazard Zone near ${lat.toFixed(3)}, ${lng.toFixed(3)}`,
        severity,
        polygon,
        reason: reason.trim() || undefined,
      });

      setSuccess(`Blocked road zone "${result.zone?.name || 'Hazard'}" created successfully.`);
      onZoneCreated?.();
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err) {
      setError((err as Error).message || 'Failed to record road blockage zone');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      aria-labelledby="blockage-modal-title"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 backdrop-blur-xs"
      role="dialog"
    >
      <div className="bg-[#141414] border border-[#262626] rounded-xl w-full max-w-lg p-6 shadow-2xl space-y-4 text-[#FAFAFA]">
        <div className="flex items-center justify-between border-b border-[#262626] pb-3">
          <div className="flex items-center gap-2">
            <IconHazard className="w-4 h-4 text-[#F87171]" />
            <h3 className="font-semibold text-sm text-[#FAFAFA]" id="blockage-modal-title">
              Register Road Network Hazard / Blockage
            </h3>
          </div>
          <button
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[#8A8A8A] hover:text-[#FAFAFA] hover:bg-[#1C1C1C] transition-colors"
            onClick={onClose}
            type="button"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#A3A3A3] leading-relaxed">
          Mark a flood-impeded or fully submerged road segment. Road vehicles under OSRM will
          reroute around this hazard zone, triggering local replan scope checks for affected
          assignments.
        </p>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#A3A3A3]" htmlFor="zoneName">
              Zone Identifier / Location Name
            </label>
            <input
              className="w-full h-9 px-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40 placeholder:text-[#8A8A8A]"
              id="zoneName"
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Old Railway Bridge Approach Road Inundated"
              required
              type="text"
              value={name}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#A3A3A3]" htmlFor="hazardSeverity">
                Hazard Severity
              </label>
              <select
                className="w-full h-9 px-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs font-medium text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40"
                id="hazardSeverity"
                onChange={(e) => setSeverity(e.target.value as HazardLevel)}
                value={severity}
              >
                <option value="BLOCKED">BLOCKED (Complete road closure)</option>
                <option value="WATER_SURGE">WATER SURGE (Swift water hazard)</option>
                <option value="CAUTION">CAUTION (Impeded transit)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#A3A3A3]" htmlFor="hazardRadius">
                Buffer Radius (km) [0.05 - 20]
              </label>
              <input
                className="w-full h-9 px-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs font-geist-mono text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40"
                id="hazardRadius"
                max="20"
                min="0.05"
                onChange={(e) => setRadiusKm(e.target.value)}
                placeholder="0.5"
                step="0.05"
                type="number"
                value={radiusKm}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 font-geist-mono">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#A3A3A3]" htmlFor="hazardLat">
                Latitude [-90° to 90°]
              </label>
              <input
                className="w-full h-9 px-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40 placeholder:text-[#8A8A8A]"
                id="hazardLat"
                max="90"
                min="-90"
                onChange={(e) => setCenterLat(e.target.value)}
                placeholder="e.g. 28.6620"
                required
                step="0.000001"
                type="number"
                value={centerLat}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-[#A3A3A3]" htmlFor="hazardLng">
                Longitude [-180° to 180°]
              </label>
              <input
                className="w-full h-9 px-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40 placeholder:text-[#8A8A8A]"
                id="hazardLng"
                max="180"
                min="-180"
                onChange={(e) => setCenterLng(e.target.value)}
                placeholder="e.g. 77.2420"
                required
                step="0.000001"
                type="number"
                value={centerLng}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-[#A3A3A3]" htmlFor="hazardReason">
              Incident Reason / Field Telemetry
            </label>
            <input
              className="w-full h-9 px-3 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs text-[#FAFAFA] focus:outline-none focus:border-[#FAFAFA]/40 placeholder:text-[#8A8A8A]"
              id="hazardReason"
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Delhi Police barricade placed due to 1.2 m water crest"
              type="text"
              value={reason}
            />
          </div>

          <div className="p-3 bg-[#1C1C1C] rounded-lg border border-[#262626] text-[11px] text-[#A3A3A3] flex items-start gap-2">
            <IconInfo className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-[#FAFAFA]">Approximate Hazard Perimeter:</strong> The
              generated polygon is an approximate circular-bounding boundary centered at the input
              coordinates. It does not represent independently surveyed or field-sensor-verified
              flooded road boundaries.
            </p>
          </div>

          <div className="pt-1">
            <label
              className="flex items-start gap-2 text-xs text-[#FAFAFA] cursor-pointer select-none"
              htmlFor="hazardConfirmation"
            >
              <input
                checked={confirmed}
                className="mt-0.5 rounded w-4 h-4 bg-[#1C1C1C] border border-[#333333] accent-[#F87171] cursor-pointer"
                id="hazardConfirmation"
                onChange={(e) => setConfirmed(e.target.checked)}
                type="checkbox"
              />
              <span className="font-medium text-[#A3A3A3]">
                I confirm these coordinates represent a reported road blockage or surge hazard.
              </span>
            </label>
          </div>

          {error && (
            <div className="p-3 bg-[#F87171]/10 border border-[#F87171]/30 rounded-lg text-xs text-[#F87171]">
              {error}
            </div>
          )}

          {success && (
            <div className="p-3 bg-[#4ADE80]/10 border border-[#4ADE80]/30 rounded-lg text-xs text-[#4ADE80]">
              {success}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#262626]">
            <button
              className="px-3.5 py-2 rounded-lg bg-[#1C1C1C] border border-[#262626] text-xs font-medium text-[#A3A3A3] hover:text-[#FAFAFA] hover:bg-[#232323] transition-colors"
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
            <button
              className="px-4 py-2 rounded-lg bg-[#F87171] text-[#0A0A0A] text-xs font-semibold hover:bg-[#FCA5A5] transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
              disabled={isSubmitting || !isFormValid}
              type="submit"
            >
              {isSubmitting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-[#0A0A0A]/30 border-t-[#0A0A0A] rounded-full animate-spin" />
                  <span>Registering...</span>
                </>
              ) : (
                <span>Register Road Closure</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
