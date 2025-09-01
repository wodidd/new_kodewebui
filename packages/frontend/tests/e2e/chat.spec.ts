import { test, expect } from '@playwright/test';

test.describe('Chat Functionality', () => {
  test.beforeEach(async ({ page }) => {
    // Login first (assuming we have a way to authenticate in tests)
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');

    // Wait for navigation after login
    await page.waitForURL('/dashboard');
  });

  test('should create new chat session', async ({ page }) => {
    await page.goto('/chat');

    // Click new session button
    await page.click('[data-testid="new-session"]');

    // Should create a new session
    await expect(page.locator('[data-testid="chat-input"]')).toBeVisible();
    await expect(page.locator('[data-testid="session-title"]')).toBeVisible();
  });

  test('should send and receive messages', async ({ page }) => {
    await page.goto('/chat');

    // Create new session if needed
    await page.click('[data-testid="new-session"]');

    // Type and send message
    await page.fill('[data-testid="chat-input"]', 'Hello, this is a test message');
    await page.click('[data-testid="send-button"]');

    // Should show user message
    await expect(page.locator('[data-testid="user-message"]')).toContainText('Hello, this is a test message');

    // Should receive AI response
    await expect(page.locator('[data-testid="ai-message"]')).toBeVisible();
  });

  test('should switch between sessions', async ({ page }) => {
    await page.goto('/chat');

    // Create first session
    await page.click('[data-testid="new-session"]');
    await page.fill('[data-testid="chat-input"]', 'First message');
    await page.click('[data-testid="send-button"]');

    // Create second session
    await page.click('[data-testid="new-session"]');
    await page.fill('[data-testid="chat-input"]', 'Second message');
    await page.click('[data-testid="send-button"]');

    // Switch back to first session
    await page.click('[data-testid="session-list"] [data-testid="session-1"]');

    // Should show first session messages
    await expect(page.locator('[data-testid="user-message"]')).toContainText('First message');
  });

  test('should handle model switching', async ({ page }) => {
    await page.goto('/chat');

    // Open model selector
    await page.click('[data-testid="model-selector"]');

    // Select different model
    await page.click('[data-testid="model-option-claude"]');

    // Send message
    await page.fill('[data-testid="chat-input"]', 'Test with Claude');
    await page.click('[data-testid="send-button"]');

    // Should show model indicator
    await expect(page.locator('[data-testid="model-indicator"]')).toContainText('Claude');
  });
});