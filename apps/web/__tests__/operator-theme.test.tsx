import React, { act } from 'react';
import { renderToString } from 'react-dom/server';
import ReactDOM from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  OperatorThemeProvider,
  useOperatorTheme,
  OPERATOR_THEME_STORAGE_KEY,
  normalizeOperatorTheme,
  readStoredOperatorTheme,
  persistOperatorTheme,
} from '../lib/theme/OperatorThemeContext';
import { OperatorTopNav } from '../components/operator/OperatorTopNav';
import OperatorLayout from '../app/operator/layout';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let mockPathname = '/operator';
vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({
    replace: vi.fn(),
    push: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
}));

const mockAuthState = {
  isAuthenticated: true,
  isLoading: false,
  operator: {
    id: 'op-001',
    name: 'Capt. R. Vance',
    username: 'eoc_operator',
    role: 'ADMIN',
  },
  logout: vi.fn(),
};

vi.mock('@/lib/auth/OperatorAuthContext', () => ({
  OperatorAuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useOperatorAuth: () => mockAuthState,
}));

function ThemeHarness() {
  const { theme, isLight, toggleTheme } = useOperatorTheme();
  return (
    <div data-testid="theme-harness" data-theme={theme} data-light={String(isLight)}>
      <button type="button" onClick={toggleTheme}>
        Toggle
      </button>
    </div>
  );
}

describe('Operator Portal Light/Dark Theme System', () => {
  const originalWindow = global.window;
  const originalDocument = global.document;

  beforeEach(() => {
    mockPathname = '/operator';
  });

  afterEach(() => {
    global.window = originalWindow;
    global.document = originalDocument;
  });

  it('normalizes stored theme strings safely and defaults invalid values to null', () => {
    expect(normalizeOperatorTheme('light')).toBe('light');
    expect(normalizeOperatorTheme('dark')).toBe('dark');
    expect(normalizeOperatorTheme('high-contrast')).toBeNull();
    expect(normalizeOperatorTheme(null)).toBeNull();
  });

  it('reads and persists operator theme to localStorage and data-operator-theme', () => {
    const store = new Map<string, string>();
    const dataset: Record<string, string> = {};

    global.window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as Window & typeof globalThis;

    global.document = {
      documentElement: { dataset, style: {} },
    } as unknown as Document;

    expect(readStoredOperatorTheme()).toBe('dark');

    persistOperatorTheme('light');
    expect(store.get(OPERATOR_THEME_STORAGE_KEY)).toBe('light');
    expect(dataset.operatorTheme).toBe('light');
    expect(readStoredOperatorTheme()).toBe('light');

    persistOperatorTheme('dark');
    expect(store.get(OPERATOR_THEME_STORAGE_KEY)).toBe('dark');
    expect(dataset.operatorTheme).toBe('dark');
    expect(readStoredOperatorTheme()).toBe('dark');
  });

  it('renders accessible theme toggle button in OperatorTopNav (defaults dark -> sun icon / Switch to light mode)', () => {
    const html = renderToString(<OperatorTopNav />);
    expect(html).toContain('data-testid="operator-theme-toggle"');
    expect(html).toContain('aria-label="Switch to light mode"');
    expect(html).toContain('title="Switch to light mode"');
    expect(html).toContain('aria-pressed="false"');
  });

  it('renders OperatorLayout with .operator-theme-root and dark class by default across SSR', () => {
    const html = renderToString(
      <OperatorLayout>
        <div>Operator Content</div>
      </OperatorLayout>,
    );
    expect(html).toContain('operator-theme-root dark');
    expect(html).toContain('data-testid="operator-theme-toggle"');
  });

  it('restores persisted light preference on mount and persists toggle changes', () => {
    const store = new Map<string, string>([[OPERATOR_THEME_STORAGE_KEY, 'light']]);
    const dataset: Record<string, string> = {};

    const createMockNode = (tag: string): Record<string, unknown> => {
      const attrs: Record<string, string> = {};
      const children: unknown[] = [];
      const listeners: Record<string, Array<(e: unknown) => void>> = {};
      return {
        tagName: tag.toUpperCase(),
        nodeType: 1,
        style: {},
        children,
        setAttribute: (k: string, v: string) => {
          attrs[k] = String(v);
        },
        getAttribute: (k: string) => attrs[k] ?? null,
        removeAttribute: (k: string) => {
          delete attrs[k];
        },
        appendChild: (c: unknown) => {
          children.push(c);
          return c;
        },
        removeChild: (c: unknown) => {
          const idx = children.indexOf(c);
          if (idx >= 0) children.splice(idx, 1);
          return c;
        },
        addEventListener: (type: string, fn: (e: unknown) => void) => {
          listeners[type] = listeners[type] || [];
          listeners[type].push(fn);
        },
        removeEventListener: vi.fn(),
        __attrs: attrs,
        __listeners: listeners,
        ownerDocument: null as unknown,
      };
    };

    const mockDoc = {
      documentElement: { dataset, style: {} },
      createElement: (tag: string) => {
        const n = createMockNode(tag);
        n.ownerDocument = mockDoc;
        return n;
      },
      createTextNode: (text: string) => ({ nodeType: 3, nodeValue: text }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      defaultView: null as unknown,
    };

    class MockHTMLIFrameElement {}
    class MockElement {}
    class MockHTMLElement extends MockElement {}

    const windowListeners: Record<string, Array<(e: unknown) => void>> = {};
    const mockWin = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
      addEventListener: (type: string, fn: (e: unknown) => void) => {
        windowListeners[type] = windowListeners[type] || [];
        windowListeners[type].push(fn);
      },
      removeEventListener: vi.fn(),
      HTMLIFrameElement: MockHTMLIFrameElement,
      Element: MockElement,
      HTMLElement: MockHTMLElement,
      document: mockDoc,
      ownerDocument: mockDoc,
    };
    mockDoc.defaultView = mockWin;

    global.window = mockWin as unknown as Window & typeof globalThis;
    global.document = mockDoc as unknown as Document;
    (globalThis as unknown as Record<string, unknown>).HTMLIFrameElement = MockHTMLIFrameElement;
    (globalThis as unknown as Record<string, unknown>).Element = MockElement;
    (globalThis as unknown as Record<string, unknown>).HTMLElement = MockHTMLElement;

    const container = mockDoc.createElement('div') as unknown as HTMLElement & {
      children: Array<Record<string, unknown>>;
    };
    const root = ReactDOM.createRoot(container);

    act(() => {
      root.render(
        <OperatorThemeProvider>
          <ThemeHarness />
        </OperatorThemeProvider>,
      );
    });

    const renderedDiv = container.children[0] as unknown as { __attrs: Record<string, string> };
    expect(renderedDiv.__attrs['data-theme']).toBe('light');
    expect(renderedDiv.__attrs['data-light']).toBe('true');
    expect(dataset.operatorTheme).toBe('light');

    // Simulate cross-tab storage event switching back to dark
    act(() => {
      for (const fn of windowListeners.storage || []) {
        fn({ key: OPERATOR_THEME_STORAGE_KEY, newValue: 'dark' });
      }
    });

    expect(renderedDiv.__attrs['data-theme']).toBe('dark');
    expect(renderedDiv.__attrs['data-light']).toBe('false');
    expect(dataset.operatorTheme).toBe('dark');

    act(() => {
      root.unmount();
    });
  });

  it('responds immediately on the very first toggle after mount and handles rapid consecutive toggles accurately', () => {
    const store = new Map<string, string>();
    const dataset: Record<string, string> = {};

    const createMockNode = (tag: string): Record<string, unknown> => {
      const attrs: Record<string, string> = {};
      const children: unknown[] = [];
      return {
        tagName: tag.toUpperCase(),
        nodeType: 1,
        style: {},
        children,
        setAttribute: (k: string, v: string) => {
          attrs[k] = String(v);
        },
        getAttribute: (k: string) => attrs[k] ?? null,
        removeAttribute: (k: string) => {
          delete attrs[k];
        },
        appendChild: (c: unknown) => {
          children.push(c);
          return c;
        },
        removeChild: (c: unknown) => {
          const idx = children.indexOf(c);
          if (idx >= 0) children.splice(idx, 1);
          return c;
        },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        __attrs: attrs,
        ownerDocument: null as unknown,
      };
    };

    const mockDoc = {
      documentElement: { dataset, style: {} },
      createElement: (tag: string) => {
        const n = createMockNode(tag);
        n.ownerDocument = mockDoc;
        return n;
      },
      createTextNode: (text: string) => ({ nodeType: 3, nodeValue: text }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      defaultView: null as unknown,
    };

    class MockHTMLIFrameElement {}
    class MockElement {}
    class MockHTMLElement extends MockElement {}

    const mockWin = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      HTMLIFrameElement: MockHTMLIFrameElement,
      Element: MockElement,
      HTMLElement: MockHTMLElement,
      document: mockDoc,
      ownerDocument: mockDoc,
    };
    mockDoc.defaultView = mockWin;

    global.window = mockWin as unknown as Window & typeof globalThis;
    global.document = mockDoc as unknown as Document;
    (globalThis as unknown as Record<string, unknown>).HTMLIFrameElement = MockHTMLIFrameElement;
    (globalThis as unknown as Record<string, unknown>).Element = MockElement;
    (globalThis as unknown as Record<string, unknown>).HTMLElement = MockHTMLElement;

    let latestToggle: (() => void) | null = null;
    function RapidToggleHarness() {
      const { theme, isLight, toggleTheme } = useOperatorTheme();
      latestToggle = toggleTheme;
      return <div data-theme={theme} data-light={String(isLight)} />;
    }

    const container = mockDoc.createElement('div') as unknown as HTMLElement & {
      children: Array<Record<string, unknown>>;
    };
    const root = ReactDOM.createRoot(container);

    act(() => {
      root.render(
        <OperatorThemeProvider>
          <RapidToggleHarness />
        </OperatorThemeProvider>,
      );
    });

    const renderedDiv = container.children[0] as unknown as { __attrs: Record<string, string> };
    expect(renderedDiv.__attrs['data-theme']).toBe('dark');

    // First click immediately after mount -> light
    act(() => {
      latestToggle?.();
    });
    expect(renderedDiv.__attrs['data-theme']).toBe('light');
    expect(store.get(OPERATOR_THEME_STORAGE_KEY)).toBe('light');
    expect(dataset.operatorTheme).toBe('light');

    // Three rapid consecutive clicks in the same batch: light -> dark -> light -> dark
    act(() => {
      latestToggle?.();
      latestToggle?.();
      latestToggle?.();
    });
    expect(renderedDiv.__attrs['data-theme']).toBe('dark');
    expect(store.get(OPERATOR_THEME_STORAGE_KEY)).toBe('dark');
    expect(dataset.operatorTheme).toBe('dark');

    // Two rapid consecutive clicks in the same batch: dark -> light -> dark
    act(() => {
      latestToggle?.();
      latestToggle?.();
    });
    expect(renderedDiv.__attrs['data-theme']).toBe('dark');
    expect(store.get(OPERATOR_THEME_STORAGE_KEY)).toBe('dark');

    // Single click: dark -> light
    act(() => {
      latestToggle?.();
    });
    expect(renderedDiv.__attrs['data-theme']).toBe('light');
    expect(store.get(OPERATOR_THEME_STORAGE_KEY)).toBe('light');

    act(() => {
      root.unmount();
    });
  });

  it('keeps Citizen Portal unaffected by scoping light overrides to .operator-theme-root and pre-painting attribute', () => {
    const rootLayoutSource = fs.readFileSync(path.resolve(__dirname, '../app/layout.tsx'), 'utf8');
    const globalsCss = fs.readFileSync(path.resolve(__dirname, '../app/globals.css'), 'utf8');
    const mapPageSource = fs.readFileSync(
      path.resolve(__dirname, '../app/operator/map/page.tsx'),
      'utf8',
    );

    expect(rootLayoutSource).toContain('floodrelay_operator_theme');
    expect(rootLayoutSource).toContain('dataset.operatorTheme');
    expect(globalsCss).toContain('.operator-theme-root.operator-light');
    expect(globalsCss).toContain("html[data-operator-theme='light'] .operator-theme-root");
    expect(mapPageSource).toContain('isLight={isOperatorLight}');
  });
});
