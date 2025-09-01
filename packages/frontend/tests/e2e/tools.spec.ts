import { test, expect } from '@playwright/test';

test.describe('Tool Functionality', () => {
  test.beforeEach(async ({ page }) => {
    // Login first
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');
  });

  test('should display available tools', async ({ page }) => {
    await page.goto('/tools');

    // Should show tools list
    await expect(page.locator('[data-testid="tools-list"]')).toBeVisible();
    await expect(page.locator('[data-testid="tool-item"]')).toHaveCount(await page.locator('[data-testid="tool-item"]').count());
  });

  test('should execute file reader tool in chat', async ({ page }) => {
    await page.goto('/chat');

    // Create new session
    await page.click('[data-testid="new-session"]');

    // Open tools panel
    await page.click('[data-testid="tools-panel-toggle"]');

    // Select file reader tool
    await page.click('[data-testid="tool-file-reader"]');

    // Fill required parameters
    await page.fill('[data-testid="tool-param-filePath"]', '/test/file.txt');

    // Execute tool
    await page.click('[data-testid="tool-execute"]');

    // Should show tool execution result
    await expect(page.locator('[data-testid="tool-result"]')).toBeVisible();
    await expect(page.locator('[data-testid="tool-execution-time"]')).toBeVisible();
  });

  test('should execute calculator tool', async ({ page }) => {
    await page.goto('/chat');

    // Create new session
    await page.click('[data-testid="new-session"]');

    // Open tools panel
    await page.click('[data-testid="tools-panel-toggle"]');

    // Select calculator tool
    await page.click('[data-testid="tool-calculator"]');

    // Fill expression parameter
    await page.fill('[data-testid="tool-param-expression"]', '2 * 15 + 10');

    // Execute tool
    await page.click('[data-testid="tool-execute"]');

    // Should show result
    await expect(page.locator('[data-testid="tool-result"]')).toContainText('40');
  });

  test('should handle tool execution errors', async ({ page }) => {
    await page.goto('/chat');

    // Create new session
    await page.click('[data-testid="new-session"]');

    // Open tools panel
    await page.click('[data-testid="tools-panel-toggle"]');

    // Select file reader tool
    await page.click('[data-testid="tool-file-reader"]');

    // Use invalid file path
    await page.fill('[data-testid="tool-param-filePath"]', '/nonexistent/file.txt');

    // Execute tool
    await page.click('[data-testid="tool-execute"]');

    // Should show error message
    await expect(page.locator('[data-testid="tool-error"]')).toBeVisible();
  });

  test('should show tool execution progress', async ({ page }) => {
    await page.goto('/chat');

    // Create new session
    await page.click('[data-testid="new-session"]');

    // Open tools panel and execute a tool
    await page.click('[data-testid="tools-panel-toggle"]');
    await page.click('[data-testid="tool-calculator"]');
    await page.fill('[data-testid="tool-param-expression"]', 'sum of first 100 numbers');

    // Execute complex calculation
    await page.click('[data-testid="tool-execute"]');

    // Should show progress indicator
    await expect(page.locator('[data-testid="tool-progress"]')).toBeVisible();

    // Should eventually show result
    await expect(page.locator('[data-testid="tool-result"]')).toBeVisible();
  });

  test('should allow tool chaining in conversation', async ({ page }) => {
    await page.goto('/chat');

    // Create new session
    await page.click('[data-testid="new-session"]');

    // Send text asking for file info
    await page.fill('[data-testid="chat-input"]', 'Please check the contents of test.txt');
    await page.click('[data-testid="send-button"]');

    // Should show file-reader tool suggestion
    await expect(page.locator('[data-testid="tool-suggestion"]')).toContainText('file-reader');

    // Execute the tool
    await page.click('[data-testid="tool-suggestion"]');
    await page.fill('[data-testid="tool-param-filePath"]', '/test/test.txt');
    await page.click('[data-testid="tool-execute"]');

    // Tool result should appear in conversation
    await expect(page.locator('[data-testid="tool-result"]')).toBeVisible();
  });
});