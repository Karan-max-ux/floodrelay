import React, { act } from 'react';
import ReactDOM from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { RescueRequest, RescueResource, Shelter } from '@floodrelay/shared';
import {
  getFleetProvenanceLabels,
  getShelterProvenanceLabels,
  mapLiveResourcesToAssets,
  mapLiveSheltersToMapShelters,
  resolveMapFleetAndShelters,
  resolveMissingPlanRequestOutcome,
} from '../components/operator/map/mapDataState';
import { formatUnservedReason } from '../components/operator/map/routeDisplay';
import { MapInspectorDrawer } from '../components/operator/map/MapInspectorDrawer';
import { STAGED_SECTOR_FLEET, STAGED_SECTOR_SHELTERS } from '../lib/fixtures/mapReferenceData';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    className,
  }: {
    children: React.ReactNode;
    href: string;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/lib/theme/OperatorThemeContext', () => ({
  useOperatorTheme: () => ({ theme: 'dark', toggleTheme: () => {}, isLight: false }),
}));

vi.mock('leaflet', () => ({
  default: {
    divIcon: (opts: unknown) => ({ opts }),
    latLngBounds: () => ({ isValid: () => false }),
  },
}));

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="leaflet-map">{children}</div>
  ),
  TileLayer: () => null,
  Marker: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Popup: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Polyline: () => null,
  Polygon: () => null,
  useMap: () => ({
    fitBounds: () => {},
    setView: () => {},
    zoomIn: () => {},
    zoomOut: () => {},
  }),
}));

vi.mock('../components/operator/map/LeafletMapWrapper', () => ({
  default: (props: {
    stagedFleet: Array<{ id: string; name: string; source?: string; status: string }>;
    stagedShelters: Array<{ id: string; name: string; source?: string }>;
  }) => (
    <div data-testid="mock-map-wrapper">
      <span data-testid="wrapped-fleet-count">{props.stagedFleet.length}</span>
      <span data-testid="wrapped-fleet-ids">{props.stagedFleet.map((f) => f.id).join(',')}</span>
      <span data-testid="wrapped-shelter-count">{props.stagedShelters.length}</span>
    </div>
  ),
}));

const mockApiClient = vi.hoisted(() => ({
  listRequests: vi.fn(),
  listAssignments: vi.fn(),
  getAssignment: vi.fn(),
  listResources: vi.fn(),
  listShelters: vi.fn(),
  proposeAssignment: vi.fn(),
  getFloodForecast: vi.fn(),
}));

vi.mock('../lib/api/client', () => ({
  apiClient: mockApiClient,
}));

import LeafletMapCanvas from '../components/operator/map/LeafletMapCanvas';
import { useMapSelection } from '../hooks/useMapSelection';
import OperatorMapPage from '../app/operator/map/page';

interface MockNode {
  tagName: string;
  nodeType: number;
  parentNode: MockNode | null;
  childNodes: MockNode[];
  children: MockNode[];
  options?: MockNode[];
  attrs: Record<string, string>;
  propsMap: Record<string, unknown>;
  listeners: Record<string, Array<(event?: Record<string, unknown>) => void>>;
  nodeValue?: string;
  textContent?: string;
  checked?: boolean;
  disabled?: boolean;
  value?: string;
  type?: string;
  className?: string;
  ownerDocument?: unknown;
  style: Record<string, string>;
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  removeAttribute: (name: string) => void;
  appendChild: (child: MockNode) => MockNode;
  insertBefore: (child: MockNode, ref: MockNode | null) => MockNode;
  removeChild: (child: MockNode) => MockNode;
  addEventListener: (type: string, fn: (event?: Record<string, unknown>) => void) => void;
  removeEventListener: (type: string, fn: (event?: Record<string, unknown>) => void) => void;
  dispatchEvent: (event: Record<string, unknown>) => boolean;
  focus: () => void;
}

function createDomEnvironment() {
  class MockNodeBase {}
  class MockElement extends MockNodeBase {}
  class MockHTMLElement extends MockElement {}
  class MockHTMLInputElement extends MockHTMLElement {}
  class MockHTMLTextAreaElement extends MockHTMLElement {}
  class MockHTMLIFrameElement extends MockHTMLElement {}
  class MockSVGElement extends MockElement {}

  interface MockDoc {
    body: MockNode;
    documentElement: { style: Record<string, string>; dataset: Record<string, string> };
    createElement: (tag: string) => MockNode;
    createElementNS: (_ns: string, tag: string) => MockNode;
    createTextNode: (text: string) => Record<string, unknown>;
    addEventListener: () => void;
    removeEventListener: () => void;
    defaultView: unknown;
  }

  const docHolder: { current?: MockDoc } = {};

  const createNode = (tagName: string): MockNode => {
    const node: MockNode = {
      tagName: tagName.toUpperCase(),
      nodeType: 1,
      parentNode: null,
      childNodes: [],
      children: [],
      get options() {
        return node.children;
      },
      attrs: {},
      propsMap: {},
      listeners: {},
      style: {},
      ownerDocument: docHolder.current,
      setAttribute(name, value) {
        node.attrs[name] = String(value);
        if (name === 'disabled') node.disabled = true;
        if (name === 'checked') node.checked = true;
        if (name === 'type') node.type = String(value);
      },
      getAttribute(name) {
        return name in node.attrs ? node.attrs[name]! : null;
      },
      removeAttribute(name) {
        delete node.attrs[name];
        if (name === 'disabled') node.disabled = false;
        if (name === 'checked') node.checked = false;
      },
      appendChild(child) {
        child.parentNode = node;
        node.childNodes.push(child);
        if (child.nodeType === 1) node.children.push(child);
        return child;
      },
      insertBefore(child, ref) {
        child.parentNode = node;
        if (!ref) return node.appendChild(child);
        const idx = node.childNodes.indexOf(ref);
        if (idx === -1) return node.appendChild(child);
        node.childNodes.splice(idx, 0, child);
        if (child.nodeType === 1) node.children = node.childNodes.filter((c) => c.nodeType === 1);
        return child;
      },
      removeChild(child) {
        const idx = node.childNodes.indexOf(child);
        if (idx !== -1) node.childNodes.splice(idx, 1);
        node.children = node.childNodes.filter((c) => c.nodeType === 1);
        child.parentNode = null;
        return child;
      },
      addEventListener(type, fn) {
        if (!node.listeners[type]) node.listeners[type] = [];
        node.listeners[type]!.push(fn);
      },
      removeEventListener(type, fn) {
        if (!node.listeners[type]) return;
        node.listeners[type] = node.listeners[type]!.filter((f) => f !== fn);
      },
      dispatchEvent(event) {
        const evt: Record<string, unknown> = {
          target: node,
          currentTarget: node,
          preventDefault: () => {},
          stopPropagation: () => {},
          ...event,
        };
        const type = String(evt.type || '');
        for (const fn of node.listeners[type] || []) fn(evt);
        const reactKey = Object.keys(node).find((k) => k.startsWith('__reactProps$'));
        const props = reactKey
          ? (node as unknown as Record<string, Record<string, (e: unknown) => void>>)[reactKey]
          : undefined;
        if (type === 'click') props?.onClick?.(evt);
        return true;
      },
      focus: () => {},
    };
    Object.setPrototypeOf(node, MockHTMLElement.prototype);
    return node;
  };

  const bodyNode = createNode('body');
  const doc: MockDoc = {
    body: bodyNode,
    documentElement: { style: {}, dataset: {} },
    createElement: (tag) => {
      const n = createNode(tag);
      n.ownerDocument = doc;
      return n;
    },
    createElementNS: (_ns, tag) => {
      const n = createNode(tag);
      n.ownerDocument = doc;
      return n;
    },
    createTextNode: (text) => ({
      nodeType: 3,
      nodeValue: String(text),
      textContent: String(text),
      parentNode: null,
      ownerDocument: doc,
    }),
    addEventListener: () => {},
    removeEventListener: () => {},
    defaultView: undefined,
  };
  docHolder.current = doc;
  bodyNode.ownerDocument = doc;
  doc.defaultView = {
    document: doc,
    ownerDocument: doc,
    HTMLElement: MockHTMLElement,
    HTMLInputElement: MockHTMLInputElement,
    HTMLTextAreaElement: MockHTMLTextAreaElement,
    HTMLIFrameElement: MockHTMLIFrameElement,
    SVGElement: MockSVGElement,
    Element: MockElement,
    Node: MockNodeBase,
  };

  Object.assign(globalThis, {
    window: doc.defaultView,
    document: doc,
    HTMLElement: MockHTMLElement,
    HTMLInputElement: MockHTMLInputElement,
    HTMLTextAreaElement: MockHTMLTextAreaElement,
    HTMLIFrameElement: MockHTMLIFrameElement,
    SVGElement: MockSVGElement,
    Element: MockElement,
    Node: MockNodeBase,
  });

  return doc;
}

function getAllText(node: MockNode): string {
  if (node.nodeType === 3) return String(node.nodeValue ?? node.textContent ?? '');
  if (!node.childNodes || node.childNodes.length === 0) {
    return String(node.nodeValue ?? node.textContent ?? '');
  }
  return node.childNodes.map(getAllText).join('');
}

function findByTestId(root: MockNode, testId: string): MockNode | null {
  if (root.nodeType === 1 && root.attrs?.['data-testid'] === testId) return root;
  for (const child of root.childNodes || []) {
    const found = findByTestId(child, testId);
    if (found) return found;
  }
  return null;
}

async function flushMicrotasks(ticks = 6): Promise<void> {
  for (let i = 0; i < ticks; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

describe('Operator Live Map — Stale Selection, Provenance Labels & Protected Fallback', () => {
  const realReq1: RescueRequest = {
    id: 'req-e0adc197',
    lat: 28.63177,
    lng: 77.21938,
    peopleCount: 3,
    urgency: 'HIGH',
    source: 'REPORTED',
    status: 'PENDING',
    verificationStatus: 'UNVERIFIED',
    createdAt: '2026-12-02T17:53:02.861Z',
  };

  const staleReq: RescueRequest = {
    id: 'req-130863d9',
    lat: 28.6315,
    lng: 77.2167,
    peopleCount: 3,
    urgency: 'MEDIUM',
    source: 'REPORTED',
    status: 'ASSIGNED',
    verificationStatus: 'UNVERIFIED',
    createdAt: '2026-11-20T17:09:28.470Z',
  };

  const realResource: RescueResource = {
    id: 'res_in_ncr_live_1',
    name: 'Delhi Boat Live 1',
    type: 'BOAT',
    capacity: 6,
    speedKmH: 25,
    lat: 28.66,
    lng: 77.24,
    status: 'ASSIGNED',
    source: 'REAL',
    verificationStatus: 'VERIFIED',
  };

  const realShelter: Shelter = {
    id: 'sh_in_ncr_live_1',
    name: 'Delhi Camp Live 1',
    lat: 28.667,
    lng: 77.228,
    capacity: 100,
    currentOccupancy: 0,
    source: 'REAL',
  };

  let container: MockNode | null = null;
  let root: ReactDOM.Root | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container = null;
  });

  describe('1. Stale Request Selection Cleanup (useMapSelection)', () => {
    it('clears stale selectedEntity and selectedResourceId when polling removes the selected request', async () => {
      const doc = createDomEnvironment();
      container = doc.createElement('div');
      root = ReactDOM.createRoot(container as unknown as HTMLElement);

      let latestState: ReturnType<typeof useMapSelection> | null = null;
      function Harness(props: {
        requests: RescueRequest[];
        requestedId: string | null;
        requestsStatus?: 'INITIAL_LOADING' | 'UP_TO_DATE' | 'OFFLINE';
      }) {
        const state = useMapSelection(props);
        latestState = state;
        return (
          <div data-testid="selected-id">
            {state.selectedEntity?.type === 'incident' ? state.selectedEntity.item.id : 'NONE'}
          </div>
        );
      }

      await act(async () => {
        root!.render(
          <Harness
            requests={[staleReq, realReq1]}
            requestedId="req-130863d9"
            requestsStatus="UP_TO_DATE"
          />,
        );
      });
      expect(latestState!.selectedEntity?.type).toBe('incident');
      expect((latestState!.selectedEntity?.item as RescueRequest).id).toBe('req-130863d9');

      await act(async () => {
        latestState!.setSelectedResourceId('res_in_ncr_live_1');
      });
      expect(latestState!.selectedResourceId).toBe('res_in_ncr_live_1');

      // Polling refresh removes req-130863d9 from requests
      await act(async () => {
        root!.render(
          <Harness requests={[realReq1]} requestedId={null} requestsStatus="UP_TO_DATE" />,
        );
      });

      expect(latestState!.selectedEntity).toBeNull();
      expect(latestState!.selectedResourceId).toBeNull();
      expect(getAllText(container)).toBe('NONE');
    });

    it('preserves selection during transient OFFLINE polling states', async () => {
      const doc = createDomEnvironment();
      container = doc.createElement('div');
      root = ReactDOM.createRoot(container as unknown as HTMLElement);

      let latestState: ReturnType<typeof useMapSelection> | null = null;
      function Harness(props: {
        requests: RescueRequest[];
        requestedId: string | null;
        requestsStatus?: 'INITIAL_LOADING' | 'UP_TO_DATE' | 'OFFLINE';
      }) {
        const state = useMapSelection(props);
        latestState = state;
        return <div>{state.selectedEntity ? 'SELECTED' : 'NONE'}</div>;
      }

      await act(async () => {
        root!.render(
          <Harness requests={[realReq1]} requestedId="req-e0adc197" requestsStatus="UP_TO_DATE" />,
        );
      });
      expect(latestState!.selectedEntity?.type).toBe('incident');

      await act(async () => {
        root!.render(<Harness requests={[]} requestedId={null} requestsStatus="OFFLINE" />);
      });
      expect(latestState!.selectedEntity?.type).toBe('incident');
    });

    it('focuses deep-linked requestedId once requests finish loading asynchronously', async () => {
      const doc = createDomEnvironment();
      container = doc.createElement('div');
      root = ReactDOM.createRoot(container as unknown as HTMLElement);

      let latestState: ReturnType<typeof useMapSelection> | null = null;
      function Harness(props: {
        requests: RescueRequest[];
        requestedId: string | null;
        requestsStatus?: 'INITIAL_LOADING' | 'UP_TO_DATE' | 'OFFLINE';
      }) {
        const state = useMapSelection(props);
        latestState = state;
        return <div>{state.selectedEntity?.type || 'NONE'}</div>;
      }

      // Initial render while requests are still loading
      await act(async () => {
        root!.render(
          <Harness requests={[]} requestedId="req-e0adc197" requestsStatus="INITIAL_LOADING" />,
        );
      });
      expect(latestState!.selectedEntity).toBeNull();

      // Requests arrive asynchronously
      await act(async () => {
        root!.render(
          <Harness requests={[realReq1]} requestedId="req-e0adc197" requestsStatus="UP_TO_DATE" />,
        );
      });
      expect(latestState!.selectedEntity?.type).toBe('incident');
      expect((latestState!.selectedEntity?.item as RescueRequest).id).toBe('req-e0adc197');
    });
  });

  describe('2. Missing / Non-PENDING Request Diagnosis for Plan Assignment', () => {
    it('identifies deleted, ASSIGNED, duplicate, and excluded requests without defaulting to NO_RESOURCE_AVAILABLE', () => {
      const deletedOutcome = resolveMissingPlanRequestOutcome('req-130863d9', [realReq1]);
      expect(deletedOutcome.reason).toBe('REQUEST_NOT_FOUND');
      expect(deletedOutcome.shouldClearSelection).toBe(true);
      expect(deletedOutcome.message).toContain('no longer exists');

      const assignedOutcome = resolveMissingPlanRequestOutcome('req-130863d9', [
        staleReq,
        realReq1,
      ]);
      expect(assignedOutcome.reason).toBe('REQUEST_NOT_PENDING');
      expect(assignedOutcome.shouldClearSelection).toBe(false);
      expect(assignedOutcome.message).toContain('ASSIGNED');

      const duplicateOutcome = resolveMissingPlanRequestOutcome('req-dup-1', [
        { ...realReq1, id: 'req-dup-1', isFlaggedDuplicate: true, duplicateOfId: 'req-e0adc197' },
      ]);
      expect(duplicateOutcome.reason).toBe('REQUEST_FLAGGED_DUPLICATE');
      expect(duplicateOutcome.message).toContain('duplicate');

      const excludedOutcome = resolveMissingPlanRequestOutcome('req-e0adc197', [realReq1]);
      expect(excludedOutcome.reason).toBe('REQUEST_EXCLUDED_BY_SOLVER');

      expect(formatUnservedReason('REQUEST_NOT_PENDING')).toContain('PENDING');
      expect(formatUnservedReason('REQUEST_NOT_FOUND')).toContain('no longer exists');
    });
  });

  describe('3. REAL vs SIMULATED Provenance Labels & Status Preservation', () => {
    it('preserves real r.status and distinguishes REAL vs SIMULATED legend/popup/drawer labels', () => {
      const mappedFleet = mapLiveResourcesToAssets([realResource]);
      expect(mappedFleet).toHaveLength(1);
      expect(mappedFleet[0]!.status).toBe('ASSIGNED');
      expect(mappedFleet[0]!.source).toBe('REAL');

      const mappedShelters = mapLiveSheltersToMapShelters([realShelter]);
      expect(mappedShelters[0]!.source).toBe('REAL');
      expect(mappedShelters[0]!.availableBeds).toBe(100);

      const realFleetLabels = getFleetProvenanceLabels(mappedFleet);
      expect(realFleetLabels.kind).toBe('REAL');
      expect(realFleetLabels.legendLabel).toBe('Active Rescue Fleet [REAL]');
      expect(realFleetLabels.legendLabel).not.toContain('SIMULATED');

      const realShelterLabels = getShelterProvenanceLabels(mappedShelters);
      expect(realShelterLabels.kind).toBe('REAL');
      expect(realShelterLabels.legendLabel).toBe('Operational Shelters [REAL]');
      expect(realShelterLabels.legendLabel).not.toContain('SIMULATED');

      const simFleetLabels = getFleetProvenanceLabels(STAGED_SECTOR_FLEET);
      expect(simFleetLabels.legendLabel).toBe('Reference Fleet [SIMULATED]');
      const simShelterLabels = getShelterProvenanceLabels(STAGED_SECTOR_SHELTERS);
      expect(simShelterLabels.legendLabel).toBe('Reference Shelter [SIMULATED · Unverified]');

      // Canvas marker popups
      const realCanvasHtml = renderToString(
        React.createElement(LeafletMapCanvas, {
          requests: [realReq1],
          stagedFleet: mappedFleet,
          stagedShelters: mappedShelters,
          selectedAssignment: null,
          layers: {
            incidents: true,
            craft: true,
            shelters: true,
            routes: true,
            blockages: false,
            repairOverlay: false,
            floodForecast: false,
          },
          urgencyFilter: 'ALL',
          selectedEntity: null,
          onSelectEntity: () => {},
          tileTheme: 'standard',
        }),
      );
      expect(realCanvasHtml).toContain('REAL • Authoritative Fleet (ASSIGNED)');
      expect(realCanvasHtml).toContain('REAL • Operational Relief Shelter');
      expect(realCanvasHtml).not.toContain('Reference Fleet (Demo Only)');
      expect(realCanvasHtml).not.toContain('Unverified Reference');

      // Inspector drawer for REAL craft & shelter
      const realCraftDrawerHtml = renderToString(
        React.createElement(MapInspectorDrawer, {
          selectedEntity: { type: 'craft', item: mappedFleet[0]! },
          onClose: () => {},
        }),
      );
      expect(realCraftDrawerHtml).toContain('Provenance Notice (REAL)');
      expect(realCraftDrawerHtml).toContain('Status: ASSIGNED');
      expect(realCraftDrawerHtml).not.toContain('Provenance Notice (SIMULATED)');

      const realShelterDrawerHtml = renderToString(
        React.createElement(MapInspectorDrawer, {
          selectedEntity: { type: 'shelter', item: mappedShelters[0]! },
          onClose: () => {},
        }),
      );
      expect(realShelterDrawerHtml).toContain('Operational Relief Shelter (REAL)');
      expect(realShelterDrawerHtml).not.toContain('Unverified Reference Shelter (SIMULATED)');
    });
  });

  describe('4. Protected Fallback & Live API Error Handling on OperatorMapPage', () => {
    it('does not silently replace failed API responses with SIMULATED fleet/shelters and requires explicit opt-in', async () => {
      const unitEmptyError = resolveMapFleetAndShelters({
        liveFleet: [],
        fleetLoadState: 'error',
        liveShelters: [],
        sheltersLoadState: 'error',
        showDemoFallback: false,
      });
      expect(unitEmptyError.fleet).toEqual([]);
      expect(unitEmptyError.shelters).toEqual([]);
      expect(unitEmptyError.isUsingDemoFleetFallback).toBe(false);

      const doc = createDomEnvironment();
      container = doc.createElement('div');
      root = ReactDOM.createRoot(container as unknown as HTMLElement);

      mockApiClient.listRequests.mockResolvedValue([realReq1]);
      mockApiClient.listAssignments.mockResolvedValue([]);
      mockApiClient.listResources.mockRejectedValue(new Error('401 Unauthorized'));
      mockApiClient.listShelters.mockRejectedValue(new Error('401 Unauthorized'));
      mockApiClient.getFloodForecast.mockResolvedValue({
        freshness: 'UNAVAILABLE',
        currentDischargeM3S: 0,
        riskCategory: 'NORMAL',
      });

      await act(async () => {
        root!.render(<OperatorMapPage />);
      });
      await flushMicrotasks();

      const errorBanner = findByTestId(container, 'live-resources-error-banner');
      expect(errorBanner).not.toBeNull();
      expect(getAllText(errorBanner!)).toContain('401 Unauthorized');
      expect(findByTestId(container, 'wrapped-fleet-count')!.textContent || getAllText(findByTestId(container, 'wrapped-fleet-count')!)).toBe('0');
      expect(getAllText(findByTestId(container, 'legend-fleet-label')!)).toBe(
        'Rescue Fleet (None Loaded)',
      );

      // Explicitly clicking demo fallback opt-in loads SIMULATED reference markers cleanly labeled
      const optInBtn = findByTestId(container, 'toggle-demo-fallback-btn');
      expect(optInBtn).not.toBeNull();
      await act(async () => {
        optInBtn!.dispatchEvent({ type: 'click' });
      });
      await flushMicrotasks();

      expect(getAllText(findByTestId(container, 'legend-fleet-label')!)).toBe(
        'Reference Fleet [SIMULATED]',
      );
      expect(getAllText(findByTestId(container, 'wrapped-fleet-ids')!)).toContain('res-boat-01');
    });

    it('displays REAL database fleet and shelter provenance labels when live DB entities load', async () => {
      const doc = createDomEnvironment();
      container = doc.createElement('div');
      root = ReactDOM.createRoot(container as unknown as HTMLElement);

      mockApiClient.listRequests.mockResolvedValue([realReq1]);
      mockApiClient.listAssignments.mockResolvedValue([]);
      mockApiClient.listResources.mockResolvedValue([realResource]);
      mockApiClient.listShelters.mockResolvedValue([realShelter]);
      mockApiClient.getFloodForecast.mockResolvedValue({
        freshness: 'UNAVAILABLE',
        currentDischargeM3S: 0,
        riskCategory: 'NORMAL',
      });

      await act(async () => {
        root!.render(<OperatorMapPage />);
      });
      await flushMicrotasks();

      expect(findByTestId(container, 'live-resources-error-banner')).toBeNull();
      expect(getAllText(findByTestId(container, 'legend-fleet-label')!)).toBe(
        'Active Rescue Fleet [REAL]',
      );
      expect(getAllText(findByTestId(container, 'legend-shelter-label')!)).toBe(
        'Operational Shelters [REAL]',
      );
      expect(getAllText(findByTestId(container, 'map-provenance-banner-badge')!)).toContain(
        'FLEET: REAL',
      );
      expect(getAllText(findByTestId(container, 'wrapped-fleet-ids')!)).toBe('res_in_ncr_live_1');
    });
  });
});
