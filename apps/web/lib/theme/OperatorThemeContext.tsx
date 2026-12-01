'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

export type OperatorTheme = 'dark' | 'light';

export const OPERATOR_THEME_STORAGE_KEY = 'floodrelay_operator_theme';

export interface OperatorThemeContextValue {
  theme: OperatorTheme;
  isLight: boolean;
  setTheme: (theme: OperatorTheme) => void;
  toggleTheme: () => void;
}

const DEFAULT_THEME_CONTEXT: OperatorThemeContextValue = {
  theme: 'dark',
  isLight: false,
  setTheme: () => {},
  toggleTheme: () => {},
};

const OperatorThemeContext = createContext<OperatorThemeContextValue>(DEFAULT_THEME_CONTEXT);

const useSafeIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function normalizeOperatorTheme(value: unknown): OperatorTheme | null {
  if (value === 'light' || value === 'dark') {
    return value;
  }
  return null;
}

export function readStoredOperatorTheme(): OperatorTheme {
  if (typeof window === 'undefined') {
    return 'dark';
  }
  try {
    const domTheme = normalizeOperatorTheme(
      typeof document !== 'undefined'
        ? document.documentElement?.dataset?.operatorTheme
        : undefined,
    );
    if (typeof window.localStorage?.getItem === 'function') {
      const stored = normalizeOperatorTheme(
        window.localStorage.getItem(OPERATOR_THEME_STORAGE_KEY),
      );
      if (stored) {
        return stored;
      }
    }
    if (domTheme) {
      return domTheme;
    }
  } catch {
    // Ignore storage access restrictions (private mode / test mocks)
  }
  return 'dark';
}

export function applyOperatorThemeAttribute(theme: OperatorTheme): void {
  if (typeof document === 'undefined') {
    return;
  }
  try {
    if (document.documentElement?.dataset) {
      document.documentElement.dataset.operatorTheme = theme;
    }
  } catch {
    // Ignore non-standard DOM environments in unit tests
  }
}

export function persistOperatorTheme(theme: OperatorTheme): void {
  applyOperatorThemeAttribute(theme);
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (typeof window.localStorage?.setItem === 'function') {
      window.localStorage.setItem(OPERATOR_THEME_STORAGE_KEY, theme);
    }
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export function OperatorThemeProvider({ children }: { children: React.ReactNode }) {
  // Always start with 'dark' to match SSR markup cleanly and prevent hydration mismatches;
  // useLayoutEffect synchronizes the persisted theme before paint.
  const [theme, setThemeState] = useState<OperatorTheme>('dark');
  const themeRef = useRef<OperatorTheme>('dark');
  const userMutatedRef = useRef<boolean>(false);

  useSafeIsomorphicLayoutEffect(() => {
    if (userMutatedRef.current) {
      applyOperatorThemeAttribute(themeRef.current);
      return;
    }
    const initial = readStoredOperatorTheme();
    themeRef.current = initial;
    setThemeState((prev) => (prev === initial ? prev : initial));
    applyOperatorThemeAttribute(initial);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return undefined;
    }
    const handleStorage = (event: StorageEvent) => {
      if (event.key === OPERATOR_THEME_STORAGE_KEY) {
        const next = normalizeOperatorTheme(event.newValue) ?? 'dark';
        if (next !== themeRef.current) {
          themeRef.current = next;
          setThemeState(next);
        }
        applyOperatorThemeAttribute(next);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setTheme = useCallback((nextTheme: OperatorTheme) => {
    userMutatedRef.current = true;
    themeRef.current = nextTheme;
    setThemeState(nextTheme);
    persistOperatorTheme(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    userMutatedRef.current = true;
    const next: OperatorTheme = themeRef.current === 'dark' ? 'light' : 'dark';
    themeRef.current = next;
    setThemeState(next);
    persistOperatorTheme(next);
  }, []);

  const value = useMemo<OperatorThemeContextValue>(
    () => ({
      theme,
      isLight: theme === 'light',
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme],
  );

  return <OperatorThemeContext.Provider value={value}>{children}</OperatorThemeContext.Provider>;
}

export function useOperatorTheme(): OperatorThemeContextValue {
  return useContext(OperatorThemeContext);
}
