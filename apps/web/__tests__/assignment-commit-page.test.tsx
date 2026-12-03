import React, { act } from 'react';
import ReactDOM from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AssignmentRecord } from '../lib/api/types';
import { ApiClientError } from '../lib/api/errors';
import {
  evaluateAssignmentCommitEligibility,
  formatCommitErrorMessage,
  INITIAL_SAFETY_CHECKLIST,
} from '../lib/assignments/commitEligibility';
import AssignmentReviewPage from '../app/operator/assignments/[id]/page';
import { apiClient } from '../lib/api/client';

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

let mockOperatorRole: 'OPERATOR' | 'DISPATCHER' | 'ADMIN' = 'ADMIN';

vi.mock('../lib/auth/OperatorAuthContext', () => ({
  useOperatorAuth: () => ({
    operator: {
      id: 'op-001',
      username: 'eoc_operator',
      name: 'Capt. R. Vance',
      role: mockOperatorRole,
    },
    isLoading: false,
    isAuthenticated: true,
    login: vi.fn(),
    logout: vi.fn(),
    refreshSession: vi.fn(),
  }),
}));

vi.mock('../lib/api/client', () => ({
  apiClient: {
    getAssignment: vi.fn(),
    commitAssignment: vi.fn(),
    modifyStop: vi.fn(),
  },
}));

interface MockNode {
  tagName: string;
  nodeType: number;
  parentNode: MockNode | null;
  childNodes: MockNode[];
  children: MockNode[];
  attrs: Record<string, string>;
  propsMap: Record<string, unknown>;
  listeners: Record<string, Array<(event?: Record<string, unknown>) => void>>;
  textContent?: string;
  checked?: boolean;
  disabled?: boolean;
  value?: string;
  title?: string;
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

  interface MockDocumentShape {
    body: MockNode;
    documentElement: { style: Record<string, string>; dataset: Record<string, string> };
    createElement: (tag: string) => MockNode;
    createElementNS: (_ns: string, tag: string) => MockNode;
    createTextNode: (text: string) => Record<string, unknown>;
    addEventListener: () => void;
    removeEventListener: () => void;
    defaultView: unknown;
  }

  const mockDocHolder: { current?: MockDocumentShape } = {};

  const createNode = (tagName: string): MockNode => {
    const node: MockNode = {
      tagName: tagName.toUpperCase(),
      nodeType: 1,
      parentNode: null,
      childNodes: [],
      children: [],
      attrs: {},
      propsMap: {},
      listeners: {},
      style: {},
      ownerDocument: undefined,
      setAttribute(name: string, value: string) {
        node.attrs[name] = String(value);
        if (name === 'disabled') {
          node.disabled = true;
        } else if (name === 'checked') {
          node.checked = true;
        } else if (name === 'title') {
          node.title = String(value);
        } else if (name === 'type') {
          node.type = String(value);
        } else if (name === 'class') {
          node.className = String(value);
        }
      },
      getAttribute(name: string) {
        return name in node.attrs ? node.attrs[name]! : null;
      },
      removeAttribute(name: string) {
        delete node.attrs[name];
        if (name === 'disabled') node.disabled = false;
        if (name === 'checked') node.checked = false;
      },
      appendChild(child: MockNode) {
        child.parentNode = node;
        node.childNodes.push(child);
        if (child.nodeType === 1) {
          node.children.push(child);
        }
        return child;
      },
      insertBefore(child: MockNode, ref: MockNode | null) {
        child.parentNode = node;
        if (!ref) {
          return node.appendChild(child);
        }
        const idx = node.childNodes.indexOf(ref);
        if (idx >= 0) {
          node.childNodes.splice(idx, 0, child);
        } else {
          node.childNodes.push(child);
        }
        if (child.nodeType === 1) {
          const elemIdx = node.children.indexOf(ref);
          if (elemIdx >= 0) {
            node.children.splice(elemIdx, 0, child);
          } else {
            node.children.push(child);
          }
        }
        return child;
      },
      removeChild(child: MockNode) {
        node.childNodes = node.childNodes.filter((c) => c !== child);
        node.children = node.children.filter((c) => c !== child);
        child.parentNode = null;
        return child;
      },
      addEventListener(type: string, fn: (event?: Record<string, unknown>) => void) {
        node.listeners[type] = node.listeners[type] || [];
        node.listeners[type].push(fn);
      },
      removeEventListener(type: string, fn: (event?: Record<string, unknown>) => void) {
        node.listeners[type] = (node.listeners[type] || []).filter((f) => f !== fn);
      },
      dispatchEvent(event: Record<string, unknown>) {
        const evtType = String(event.type || '');
        const listeners = node.listeners[evtType] || [];
        const evtPayload = {
          target: node,
          currentTarget: node,
          preventDefault: () => {},
          stopPropagation: () => {},
          ...event,
        };
        for (const fn of listeners) {
          fn(evtPayload);
        }
        return true;
      },
      focus() {},
    };

    Object.setPrototypeOf(node, MockHTMLElement.prototype);
    if (mockDocHolder.current) {
      node.ownerDocument = mockDocHolder.current;
    }
    return node;
  };

  const bodyNode = createNode('body');
  const mockDoc: MockDocumentShape = {
    body: bodyNode,
    documentElement: { style: {}, dataset: {} },
    createElement: (tag: string) => {
      const n = createNode(tag);
      n.ownerDocument = mockDoc;
      return n;
    },
    createElementNS: (_ns: string, tag: string) => {
      const n = createNode(tag);
      n.ownerDocument = mockDoc;
      return n;
    },
    createTextNode: (text: string) => ({
      nodeType: 3,
      nodeValue: text,
      textContent: text,
      parentNode: null as MockNode | null,
      ownerDocument: mockDoc,
    }),
    addEventListener: () => {},
    removeEventListener: () => {},
    defaultView: null as unknown,
  };
  mockDocHolder.current = mockDoc;
  bodyNode.ownerDocument = mockDoc;

  const mockWin = {
    document: mockDoc,
    ownerDocument: mockDoc,
    HTMLElement: MockHTMLElement,
    HTMLInputElement: MockHTMLInputElement,
    HTMLTextAreaElement: MockHTMLTextAreaElement,
    HTMLIFrameElement: MockHTMLIFrameElement,
    SVGElement: MockSVGElement,
    Element: MockElement,
    Node: MockNodeBase,
    Event: class {
      type: string;
      constructor(type: string) {
        this.type = type;
      }
    },
    MouseEvent: class {
      type: string;
      constructor(type: string) {
        this.type = type;
      }
    },
    KeyboardEvent: class {
      type: string;
      constructor(type: string) {
        this.type = type;
      }
    },
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  mockDoc.defaultView = mockWin;

  global.window = mockWin as unknown as Window & typeof globalThis;
  global.document = mockDoc as unknown as Document;
  Object.assign(globalThis, {
    Element: MockElement,
    HTMLElement: MockHTMLElement,
    HTMLInputElement: MockHTMLInputElement,
    HTMLTextAreaElement: MockHTMLTextAreaElement,
    HTMLIFrameElement: MockHTMLIFrameElement,
    SVGElement: MockSVGElement,
    Node: MockNodeBase,
  });

  return { mockDoc };
}

function getAllText(node: MockNode & { nodeValue?: string }): string {
  if (node.nodeType === 3) {
    return node.nodeValue ?? node.textContent ?? '';
  }
  if ((node.childNodes || []).length === 0) {
    return node.textContent || '';
  }
  return (node.childNodes || []).map((c) => getAllText(c)).join('');
}

function findByTestId(root: MockNode, testId: string): MockNode | null {
  if (root.attrs?.['data-testid'] === testId) return root;
  for (const child of root.childNodes || []) {
    if (child.nodeType === 1) {
      const found = findByTestId(child, testId);
      if (found) return found;
    }
  }
  return null;
}

function isDisabled(node: MockNode | null): boolean {
  if (!node) throw new Error('Node not found');
  return Boolean(node.disabled) || 'disabled' in node.attrs;
}

function triggerClick(node: MockNode) {
  if (isDisabled(node)) return;
  const reactPropsKey = Object.keys(node).find((k) => k.startsWith('__reactProps$'));
  const reactProps = reactPropsKey
    ? (node as unknown as Record<string, Record<string, unknown>>)[reactPropsKey]
    : null;
  if (reactProps && typeof reactProps.onClick === 'function') {
    (reactProps.onClick as (e: unknown) => void)({
      type: 'click',
      target: node,
      currentTarget: node,
      preventDefault: () => {},
      stopPropagation: () => {},
    });
    return;
  }
  node.dispatchEvent({ type: 'click', bubbles: true });
}

function toggleCheckbox(node: MockNode, checked: boolean) {
  node.checked = checked;
  const reactPropsKey = Object.keys(node).find((k) => k.startsWith('__reactProps$'));
  const reactProps = reactPropsKey
    ? (node as unknown as Record<string, Record<string, unknown>>)[reactPropsKey]
    : null;
  if (reactProps && typeof reactProps.onChange === 'function') {
    (reactProps.onChange as (e: unknown) => void)({
      type: 'change',
      target: { ...node, checked },
      currentTarget: { ...node, checked },
      preventDefault: () => {},
      stopPropagation: () => {},
    });
  } else {
    node.dispatchEvent({ type: 'change', bubbles: true, target: { checked } });
  }
}

function makeFulfilledParams(id: string): Promise<{ id: string }> {
  const promise = Promise.resolve({ id }) as Promise<{ id: string }> & {
    status: string;
    value: { id: string };
  };
  promise.status = 'fulfilled';
  promise.value = { id };
  return promise;
}

function buildEligibleRealPlan(overrides: Partial<AssignmentRecord> = {}): AssignmentRecord {
  return {
    id: 'assign_real_eligible_01',
    scenarioId: 'scenario-delhi-yamuna-demo',
    status: 'PROPOSED',
    provenance: 'REAL',
    hasSimulatedResources: false,
    hasSimulatedRequests: false,
    hasSimulatedShelters: false,
    hasUnresolvedProvenance: false,
    metrics: {
      coveragePercent: 100,
      totalTravelTimeMinutes: 32.18,
      totalTravelDistanceKm: 16.09,
      highPriorityWaitTimeMinutes: 14.64,
      solveDurationMs: 4,
      servedRequestsCount: 2,
      unservedRequestsCount: 0,
    },
    unserved: [],
    routes: [
      {
        resourceId: 'res_truck_ncr_1',
        totalTravelDistanceKm: 16.09,
        totalDurationMinutes: 32.18,
        servedRequestIds: ['req-2e8b0c4f', 'req-ae9c9085'],
        stops: [
          {
            stopNumber: 1,
            type: 'PICKUP',
            targetId: 'req-2e8b0c4f',
            lat: 28.67,
            lng: 77.22,
            passengersPickedUp: 3,
            passengersDroppedOff: 0,
            estimatedArrivalMinutes: 10,
            isFrozen: false,
          },
          {
            stopNumber: 2,
            type: 'PICKUP',
            targetId: 'req-ae9c9085',
            lat: 28.68,
            lng: 77.23,
            passengersPickedUp: 3,
            passengersDroppedOff: 0,
            estimatedArrivalMinutes: 19,
            isFrozen: false,
          },
          {
            stopNumber: 3,
            type: 'DROPOFF',
            targetId: 'shelter-real-delhi-1',
            lat: 28.69,
            lng: 77.24,
            passengersPickedUp: 0,
            passengersDroppedOff: 6,
            estimatedArrivalMinutes: 32,
            isFrozen: false,
          },
        ],
      },
    ],
    createdAt: '2026-12-02T16:31:09.010Z',
    updatedAt: '2026-12-02T16:31:09.010Z',
    ...overrides,
  };
}

describe('Operator Assignment Detail Page — Commit Eligibility & Transaction Workflow', () => {
  const originalWindow = global.window;
  const originalDocument = global.document;

  beforeEach(() => {
    vi.clearAllMocks();
    mockOperatorRole = 'ADMIN';
  });

  afterEach(() => {
    global.window = originalWindow;
    global.document = originalDocument;
  });

  describe('Unit Eligibility & Error Formatting Rules', () => {
    it('1. disables commit when required safety acknowledgements are incomplete (0/3, 1/3, 2/3)', () => {
      const plan = buildEligibleRealPlan();

      expect(
        evaluateAssignmentCommitEligibility({
          plan,
          canCommit: true,
          checklist: { ...INITIAL_SAFETY_CHECKLIST },
        }),
      ).toMatchObject({
        canCommitPlan: false,
        allChecked: false,
        blockingReason: 'Acknowledge all 3 checklist safety items before committing.',
      });

      expect(
        evaluateAssignmentCommitEligibility({
          plan,
          canCommit: true,
          checklist: { draftClearance: true, shelterCapacity: false, medicalProtocol: false },
        }).canCommitPlan,
      ).toBe(false);

      expect(
        evaluateAssignmentCommitEligibility({
          plan,
          canCommit: true,
          checklist: { draftClearance: true, shelterCapacity: true, medicalProtocol: false },
        }).canCommitPlan,
      ).toBe(false);
    });

    it('2. enables commit when status is PROPOSED, provenance is REAL, routes exist, operator is authorized, and all 3 boxes checked', () => {
      const plan = buildEligibleRealPlan();
      const result = evaluateAssignmentCommitEligibility({
        plan,
        canCommit: true,
        checklist: { draftClearance: true, shelterCapacity: true, medicalProtocol: true },
      });

      expect(result.canCommitPlan).toBe(true);
      expect(result.blockingReason).toBeNull();
      expect(result.isSimulatedPlan).toBe(false);
      expect(result.hasRoutesWithStops).toBe(true);
    });

    it('4. blocks MIXED / simulated-shelter plans (like assign_1796229069007_s3l4q) with an explicit shelter provenance reason even when all 3 boxes are checked', () => {
      const mixedShelterPlan = buildEligibleRealPlan({
        id: 'assign_1796229069007_s3l4q',
        provenance: 'MIXED',
        hasSimulatedResources: false,
        hasSimulatedRequests: false,
        hasSimulatedShelters: true,
        hasUnresolvedProvenance: false,
      });

      const result = evaluateAssignmentCommitEligibility({
        plan: mixedShelterPlan,
        canCommit: true,
        checklist: { draftClearance: true, shelterCapacity: true, medicalProtocol: true },
      });

      expect(result.canCommitPlan).toBe(false);
      expect(result.isSimulatedPlan).toBe(true);
      expect(result.simulatedReasons).toEqual(['simulated destination shelter(s)']);
      expect(result.blockingReason).toContain('simulated destination shelter(s)');
    });

    it('4b. blocks empty plans with zero route stops and unauthorized OPERATOR role with clear reasons', () => {
      const emptyPlan = buildEligibleRealPlan({ routes: [], stops: [] });
      const emptyResult = evaluateAssignmentCommitEligibility({
        plan: emptyPlan,
        canCommit: true,
        checklist: { draftClearance: true, shelterCapacity: true, medicalProtocol: true },
      });
      expect(emptyResult.canCommitPlan).toBe(false);
      expect(emptyResult.blockingReason).toContain('zero route stops');

      const roleResult = evaluateAssignmentCommitEligibility({
        plan: buildEligibleRealPlan(),
        canCommit: false,
        checklist: { draftClearance: true, shelterCapacity: true, medicalProtocol: true },
      });
      expect(roleResult.canCommitPlan).toBe(false);
      expect(roleResult.blockingReason).toContain('Dispatcher or Admin authorization');
    });

    it('5. formats specific HTTP 409 backend validation codes without masking them as Version Conflict', () => {
      const simShelterErr = new ApiClientError({
        statusCode: 409,
        code: 'SIMULATED_SHELTER_FORBIDDEN',
        message: 'Cannot commit assignment plan containing simulated destination shelter',
      });
      expect(formatCommitErrorMessage(simShelterErr)).toContain('simulated destination shelters');
      expect(formatCommitErrorMessage(simShelterErr)).not.toContain('Version Conflict');

      const alreadyAssignedErr = new ApiClientError({
        statusCode: 409,
        code: 'REQUEST_ALREADY_ASSIGNED',
        message: 'Request is no longer PENDING',
      });
      expect(formatCommitErrorMessage(alreadyAssignedErr)).toContain(
        'already been assigned to another plan',
      );
      expect(formatCommitErrorMessage(alreadyAssignedErr)).not.toContain('Version Conflict');

      const shelterFullErr = new ApiClientError({
        statusCode: 409,
        code: 'SHELTER_CAPACITY_EXCEEDED',
        message: 'Shelter capacity exceeded',
      });
      expect(formatCommitErrorMessage(shelterFullErr)).toContain('Shelter Capacity Exceeded (409)');

      const resourceConflictErr = new ApiClientError({
        statusCode: 409,
        code: 'RESOURCE_ALREADY_COMMITTED',
        message: 'Resource already has committed stops',
      });
      expect(formatCommitErrorMessage(resourceConflictErr)).toContain('Resource Conflict (409)');

      const duplicateCommitErr = new ApiClientError({
        statusCode: 409,
        code: 'ALREADY_COMMITTED',
        message: 'Already committed',
      });
      expect(formatCommitErrorMessage(duplicateCommitErr)).toContain('Version Conflict (409)');
    });
  });

  describe('Mounted AssignmentReviewPage UI Interactions', () => {
    it('1, 2 & 3. disables Confirm & Commit Assignment Plan until all 3 checkboxes are checked, then enables and completes commit', async () => {
      const { mockDoc } = createDomEnvironment();
      const proposedPlan = buildEligibleRealPlan();
      const committedPlan = buildEligibleRealPlan({
        status: 'COMMITTED',
        committedBy: 'eoc_operator',
        committed_by: 'eoc_operator',
        committedAt: '2026-12-02T16:45:00.000Z',
        committed_at: '2026-12-02T16:45:00.000Z',
        routes: proposedPlan.routes?.map((r) => ({
          ...r,
          stops: r.stops.map((s) => ({ ...s, isFrozen: true })),
        })),
      });

      vi.mocked(apiClient.getAssignment).mockResolvedValue(proposedPlan);
      vi.mocked(apiClient.commitAssignment).mockResolvedValue(committedPlan);

      const container = mockDoc.createElement('div');
      const root = ReactDOM.createRoot(container as unknown as HTMLElement);

      await act(async () => {
        root.render(<AssignmentReviewPage params={makeFulfilledParams(proposedPlan.id)} />);
      });

      const confirmTrigger = findByTestId(container, 'commit-confirm-trigger-button');
      const headerTrigger = findByTestId(container, 'commit-header-button');
      expect(isDisabled(confirmTrigger)).toBe(true);
      expect(isDisabled(headerTrigger)).toBe(true);

      const cb1 = findByTestId(container, 'checklist-draft-clearance')!;
      const cb2 = findByTestId(container, 'checklist-shelter-capacity')!;
      const cb3 = findByTestId(container, 'checklist-medical-protocol')!;

      // Check 2 of 3 -> still disabled
      await act(async () => {
        toggleCheckbox(cb1, true);
        toggleCheckbox(cb2, true);
      });
      expect(isDisabled(findByTestId(container, 'commit-confirm-trigger-button'))).toBe(true);

      // Check 3rd -> button enabled and blocking reason cleared
      await act(async () => {
        toggleCheckbox(cb3, true);
      });
      expect(isDisabled(findByTestId(container, 'commit-confirm-trigger-button'))).toBe(false);
      expect(isDisabled(findByTestId(container, 'commit-header-button'))).toBe(false);
      expect(findByTestId(container, 'commit-blocking-reason')).toBeNull();

      // Open modal and submit commit
      await act(async () => {
        triggerClick(findByTestId(container, 'commit-confirm-trigger-button')!);
      });
      const modalSubmit = findByTestId(container, 'commit-modal-submit');
      expect(modalSubmit).not.toBeNull();

      await act(async () => {
        triggerClick(modalSubmit!);
      });

      expect(apiClient.commitAssignment).toHaveBeenCalledTimes(1);
      expect(apiClient.commitAssignment).toHaveBeenCalledWith(proposedPlan.id, {
        operatorId: 'eoc_operator',
        notes: undefined,
      });
      expect(getAllText(container)).toContain('Plan Committed & Frozen');
      expect(getAllText(container)).toContain('successfully committed');

      act(() => {
        root.unmount();
      });
    });

    it('4. keeps Confirm & Commit Assignment Plan disabled on mixed/simulated shelter plans after all 3 checkboxes are checked and displays the exact blocking reason', async () => {
      const { mockDoc } = createDomEnvironment();
      const mixedPlan = buildEligibleRealPlan({
        id: 'assign_1796229069007_s3l4q',
        provenance: 'MIXED',
        hasSimulatedShelters: true,
      });

      vi.mocked(apiClient.getAssignment).mockResolvedValue(mixedPlan);

      const container = mockDoc.createElement('div');
      const root = ReactDOM.createRoot(container as unknown as HTMLElement);

      await act(async () => {
        root.render(<AssignmentReviewPage params={makeFulfilledParams(mixedPlan.id)} />);
      });

      await act(async () => {
        toggleCheckbox(findByTestId(container, 'checklist-draft-clearance')!, true);
        toggleCheckbox(findByTestId(container, 'checklist-shelter-capacity')!, true);
        toggleCheckbox(findByTestId(container, 'checklist-medical-protocol')!, true);
      });

      const confirmTrigger = findByTestId(container, 'commit-confirm-trigger-button');
      const reasonEl = findByTestId(container, 'commit-blocking-reason');

      expect(isDisabled(confirmTrigger)).toBe(true);
      expect(reasonEl).not.toBeNull();
      expect(getAllText(reasonEl!)).toContain('simulated destination shelter(s)');
      expect(getAllText(container)).toContain('Optimal Feasibility: Zero Unserved Requests');

      act(() => {
        root.unmount();
      });
    });

    it('5 & 7. surfaces specific 409 domain validation errors and database transaction failures properly without crashing', async () => {
      const { mockDoc } = createDomEnvironment();
      const realPlan = buildEligibleRealPlan();
      vi.mocked(apiClient.getAssignment).mockResolvedValue(realPlan);
      vi.mocked(apiClient.commitAssignment)
        .mockRejectedValueOnce(
          new ApiClientError({
            statusCode: 409,
            code: 'SHELTER_CAPACITY_EXCEEDED',
            message: 'Shelter "sh-1" capacity exceeded',
          }),
        )
        .mockRejectedValueOnce(
          new ApiClientError({
            statusCode: 500,
            code: 'INTERNAL_ERROR',
            message: 'Database transaction failed and was rolled back',
          }),
        );

      const container = mockDoc.createElement('div');
      const root = ReactDOM.createRoot(container as unknown as HTMLElement);

      await act(async () => {
        root.render(<AssignmentReviewPage params={makeFulfilledParams(realPlan.id)} />);
      });

      await act(async () => {
        toggleCheckbox(findByTestId(container, 'checklist-draft-clearance')!, true);
        toggleCheckbox(findByTestId(container, 'checklist-shelter-capacity')!, true);
        toggleCheckbox(findByTestId(container, 'checklist-medical-protocol')!, true);
      });

      await act(async () => {
        triggerClick(findByTestId(container, 'commit-confirm-trigger-button')!);
      });

      // First failure: 409 SHELTER_CAPACITY_EXCEEDED must NOT be masked as Version Conflict
      await act(async () => {
        triggerClick(findByTestId(container, 'commit-modal-submit')!);
      });

      const banner1 = findByTestId(container, 'commit-error-banner');
      expect(banner1).not.toBeNull();
      expect(getAllText(banner1!)).toContain('Shelter Capacity Exceeded (409)');
      expect(getAllText(banner1!)).not.toContain('Version Conflict');

      // Second failure: 500 transaction error must surface clearly
      await act(async () => {
        triggerClick(findByTestId(container, 'commit-modal-submit')!);
      });

      const banner2 = findByTestId(container, 'commit-error-banner');
      expect(banner2).not.toBeNull();
      expect(getAllText(banner2!)).toContain('Database transaction failed and was rolled back');

      act(() => {
        root.unmount();
      });
    });

    it('6. prevents duplicate in-flight commits when the submit button is clicked twice rapidly', async () => {
      const { mockDoc } = createDomEnvironment();
      const realPlan = buildEligibleRealPlan();
      let resolveCommit: ((value: AssignmentRecord) => void) | undefined;
      const pendingCommit = new Promise<AssignmentRecord>((resolve) => {
        resolveCommit = resolve;
      });

      vi.mocked(apiClient.getAssignment).mockResolvedValue(realPlan);
      vi.mocked(apiClient.commitAssignment).mockReturnValue(pendingCommit);

      const container = mockDoc.createElement('div');
      const root = ReactDOM.createRoot(container as unknown as HTMLElement);

      await act(async () => {
        root.render(<AssignmentReviewPage params={makeFulfilledParams(realPlan.id)} />);
      });

      await act(async () => {
        toggleCheckbox(findByTestId(container, 'checklist-draft-clearance')!, true);
        toggleCheckbox(findByTestId(container, 'checklist-shelter-capacity')!, true);
        toggleCheckbox(findByTestId(container, 'checklist-medical-protocol')!, true);
      });

      await act(async () => {
        triggerClick(findByTestId(container, 'commit-confirm-trigger-button')!);
      });

      // Click submit twice before promise settles
      await act(async () => {
        triggerClick(findByTestId(container, 'commit-modal-submit')!);
      });
      expect(isDisabled(findByTestId(container, 'commit-modal-submit'))).toBe(true);
      await act(async () => {
        triggerClick(findByTestId(container, 'commit-modal-submit')!);
      });

      expect(apiClient.commitAssignment).toHaveBeenCalledTimes(1);

      await act(async () => {
        resolveCommit?.(
          buildEligibleRealPlan({
            status: 'COMMITTED',
            committedBy: 'eoc_operator',
            committed_by: 'eoc_operator',
            committedAt: '2026-12-02T16:45:00.000Z',
            committed_at: '2026-12-02T16:45:00.000Z',
          }),
        );
      });

      expect(getAllText(container)).toContain('Plan Committed & Frozen');

      act(() => {
        root.unmount();
      });
    });
  });
});
