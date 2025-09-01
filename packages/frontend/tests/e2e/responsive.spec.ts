import { test, expect, devices } from '@playwright/test';

test.describe('Cross-device Responsive Design', () => {
  test.describe('Mobile View (iPhone 12)', () => {
    test.use({ ...devices['iPhone 12'] });

    test.beforeEach(async ({ page }) => {
      // Login
      await page.goto('/auth/login');
      await page.fill('input[type="email"]', 'test@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
    });

    test('should display mobile-optimized chat interface', async ({ page }) => {
      await page.goto('/chat');

      // Mobile navigation should be hamburger menu
      await expect(page.locator('[data-testid="mobile-nav-toggle"]')).toBeVisible();

      // Chat input should be appropriately sized
      await expect(page.locator('[data-testid="chat-input"]')).toBeVisible();
      const inputBox = page.locator('[data-testid="chat-input"]');
      const inputRect = await inputBox.boundingBox();
      expect(inputRect?.width).toBeLessThanOrEqual(390); // iPhone 12 viewport width minus padding

      // Messages should be readable on mobile
      await page.fill('[data-testid="chat-input"]', 'Mobile test');
      await page.click('[data-testid="send-button"]');
      await expect(page.locator('[data-testid="user-message"]')).toBeVisible();
    });

    test('should handle mobile tool panel', async ({ page }) => {
      await page.goto('/chat');

      // Create session
      await page.click('[data-testid="new-session"]');

      // Tool panel should be accessible on mobile
      await page.click('[data-testid="tools-panel-toggle"]');

      // Panel should appear as overlay or drawer
      await expect(page.locator('[data-testid="tools-panel"]')).toBeVisible();

      // Should be able to select tools on mobile
      await page.click('[data-testid="tool-calculator"]');
      await expect(page.locator('[data-testid="tool-calculator-params"]')).toBeVisible();
    });
  });

  test.describe('Tablet View (iPad)', () => {
    test.use({ ...devices['iPad Pro'] });

    test.beforeEach(async ({ page }) => {
      await page.goto('/auth/login');
      await page.fill('input[type="email"]', 'test@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
    });

    test('should display tablet-optimized layout', async ({ page }) => {
      await page.goto('/chat');

      // Should show both sidebar and main chat area
      await expect(page.locator('[data-testid="sidebar"]')).toBeVisible();
      await expect(page.locator('[data-testid="chat-container"]')).toBeVisible();

      // Sidebar should be appropriately sized for tablet
      const sidebar = page.locator('[data-testid="sidebar"]');
      const sidebarRect = await sidebar.boundingBox();
      expect(sidebarRect?.width).toBeGreaterThan(200);
    });

    test('should handle tablet-specific interactions', async ({ page }) => {
      await page.goto('/chat');

      // Create multiple sessions
      await page.click('[data-testid="new-session"]');
      await page.fill('[data-testid="chat-input"]', 'Tablet session 1');
      await page.click('[data-testid="send-button"]');

      await page.click('[data-testid="new-session"]');
      await page.fill('[data-testid="chat-input"]', 'Tablet session 2');
      await page.click('[data-testid="send-button"]');

      // Session switching should work smoothly on tablet
      await page.click('[data-testid="session-list"] [data-testid="session-1"]');
      await expect(page.locator('[data-testid="user-message"]')).toContainText('Tablet session 1');
    });
  });

  test.describe('Desktop View', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/auth/login');
      await page.fill('input[type="email"]', 'test@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');
    });

    test('should display full desktop layout', async ({ page }) => {
      await page.goto('/chat');

      // Should show complete layout
      await expect(page.locator('[data-testid="navbar"]')).toBeVisible();
      await expect(page.locator('[data-testid="sidebar"]')).toBeVisible();
      await expect(page.locator('[data-testid="chat-container"]')).toBeVisible();
      await expect(page.locator('[data-testid="tools-panel"]')).toBeVisible();

      // Test window resizing
      await page.setViewportSize({ width: 1920, height: 1080 });

      // Layout should adapt
      const containerRect = await page.locator('[data-testid="chat-container"]').boundingBox();
      expect(containerRect?.width).toBeGreaterThan(800);
    });

    test('should handle desktop multi-window features', async ({ page }) => {
      await page.goto('/chat');

      // Test side-by-side session view (if implemented)
      await page.click('[data-testid="new-session"]');
      await page.fill('[data-testid="chat-input"]', 'Desktop test');
      await page.click('[data-testid="send-button"]');

      // On desktop, should have space for additional features
      await expect(page.locator('[data-testid="session-info"]')).toBeVisible();
    });
  });

  test.describe('Orientation Changes', () => {
    test('should adapt to orientation changes', async ({ page }) => {
      await page.goto('/auth/login');
      await page.fill('input[type="email"]', 'test@example.com');
      await page.fill('input[type="password"]', 'password123');
      await page.click('button[type="submit"]');
      await page.waitForURL('/dashboard');

      await page.goto('/chat');

      // Set portrait orientation
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(page.locator('[data-testid="chat-container"]')).toBeVisible();

      // Set landscape orientation
      await page.setViewportSize({ width: 844, height: 390 });
      await expect(page.locator('[data-testid="chat-container"]')).toBeVisible();
    });
  });

  test.describe('Breakpoint Testing', () => {
    const breakpoints = [
      { name: 'mobile', width: 375, height: 667 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'desktop', width: 1200, height: 800 },
      { name: 'large', width: 1920, height: 1080 }
    ];

    breakpoints.forEach(({ name, width, height }) => {
      test(`should work at ${name} breakpoint (${width}x${height})`, async ({ page }) => {
        await page.setViewportSize({ width, height });

        await page.goto('/auth/login');
        await page.fill('input[type="email"]', 'test@example.com');
        await page.fill('input[type="password"]', 'password123');
        await page.click('button[type="submit"]');
        await page.waitForURL('/dashboard');

        await page.goto('/chat');

        // Basic functionality should work at all breakpoints
        await expect(page.locator('[data-testid="chat-container"]')).toBeVisible();
        await expect(page.locator('[data-testid="chat-input"]')).toBeVisible();

        await page.fill('[data-testid="chat-input"]', `Testing ${name} breakpoint`);
        await page.click('[data-testid="send-button"]');

        const messageText = await page.locator('[data-testid="user-message"]').textContent();
        expect(messageText).toContain(`Testing ${name} breakpoint`);
      });
    });
  });

  test.describe('Touch Interactions', () => {
    test.use({ ...devices['iPhone 12'] });

    test('should support touch interactions on mobile', async ({ page }) => {
      await page.goto('/auth/login');

      // Touch interactions
      await page.tap('input[type="email"]');
      await page.fill('input[type="email"]', 'test@example.com');

      await page.tap('input[type="password"]');
      await page.fill('input[type="password"]', 'password123');

      await page.tap('button[type="submit"]');
      await page.waitForURL('/dashboard');
    });
  });
});