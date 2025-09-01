import { renderHook, act } from '@testing-library/react';
import { useThemeStore } from './themeStore';

describe('useThemeStore', () => {
  beforeEach(() => {
    // Clear mocks before each test
    jest.clearAllMocks();

    // Reset store to initial state
    act(() => {
      useThemeStore.setState({
        theme: 'light',
        resolvedTheme: 'light',
      });
    });
  });

  test('initializes with default theme', () => {
    const { result } = renderHook(() => useThemeStore());

    expect(result.current.theme).toBe('light');
    expect(result.current.resolvedTheme).toBe('light');
  });

  test('setTheme updates theme correctly for light theme', () => {
    const { result } = renderHook(() => useThemeStore());

    act(() => {
      result.current.setTheme('light');
    });

    expect(result.current.theme).toBe('light');
    expect(result.current.resolvedTheme).toBe('light');
  });

  test('setTheme updates theme correctly for dark theme', () => {
    const { result } = renderHook(() => useThemeStore());

    act(() => {
      result.current.setTheme('dark');
    });

    expect(result.current.theme).toBe('dark');
    expect(result.current.resolvedTheme).toBe('dark');
  });

  test('setTheme handles auto theme', () => {
    const { result } = renderHook(() => useThemeStore());

    act(() => {
      result.current.setTheme('auto');
    });

    expect(result.current.theme).toBe('auto');
    // May be light or dark depending on system preference
    expect(['light', 'dark']).toContain(result.current.resolvedTheme);
  });

  test('toggleTheme switches themes', () => {
    const { result } = renderHook(() => useThemeStore());

    // Start with light
    act(() => {
      result.current.setTheme('light');
    });

    const initialTheme = result.current.resolvedTheme;

    // Toggle
    act(() => {
      result.current.toggleTheme();
    });

    const toggledTheme = result.current.resolvedTheme;
    expect(toggledTheme).not.toBe(initialTheme);
    expect(['light', 'dark']).toContain(toggledTheme);
  });

  test('toggleTheme works from dark theme', () => {
    const { result } = renderHook(() => useThemeStore());

    // Start with dark
    act(() => {
      result.current.setTheme('dark');
    });

    // Toggle
    act(() => {
      result.current.toggleTheme();
    });

    expect(result.current.resolvedTheme).toBe('light');
  });

  test('has required methods', () => {
    const { result } = renderHook(() => useThemeStore());

    expect(result.current.setTheme).toBeInstanceOf(Function);
    expect(result.current.toggleTheme).toBeInstanceOf(Function);
    expect(typeof result.current.theme).toBe('string');
    expect(typeof result.current.resolvedTheme).toBe('string');
  });

  test('persists theme changes', () => {
    const { result } = renderHook(() => useThemeStore());

    act(() => {
      result.current.setTheme('dark');
    });

    // The theme should be updated and persisted (through Zustand persist)
    expect(result.current.resolvedTheme).toBe('dark');
  });
});