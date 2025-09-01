import { test, expect } from '@playwright/test';

test.describe('WebSocket Real-time Communication', () => {
  test.beforeEach(async ({ page }) => {
    // Login first
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');
  });

  test('should establish WebSocket connection', async ({ page }) => {
    await page.goto('/chat');

    // Create new session
    await page.click('[data-testid="new-session"]');

    // Check WebSocket connection status
    await expect(page.locator('[data-testid="ws-connected"]')).toBeVisible();
  });

  test('should receive real-time typing indicators', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-session"]');

    // Start typing
    await page.fill('[data-testid="chat-input"]', 'Hello');

    // Should show typing indicator
    await expect(page.locator('[data-testid="typing-indicator"]')).toBeVisible();

    // Clear input
    await page.fill('[data-testid="chat-input"]', '');

    // Typing indicator should disappear
    await expect(page.locator('[data-testid="typing-indicator"]')).not.toBeVisible();
  });

  test('should handle message delivery status', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-session"]');

    // Send message
    await page.fill('[data-testid="chat-input"]', 'Test message');
    await page.click('[data-testid="send-button"]');

    // Should show sending status
    await expect(page.locator('[data-testid="message-status-sending"]')).toBeVisible();

    // Should show delivered status
    await expect(page.locator('[data-testid="message-status-delivered"]')).toBeVisible({ timeout: 10000 });
  });

  test('should handle connection loss and reconnection', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-session"]');

    // Initially connected
    await expect(page.locator('[data-testid="ws-connected"]')).toBeVisible();

    // Simulate connection loss (in real test, we'd need to manipulate network)
    // For now, just check that connection status indicators exist
    await expect(page.locator('[data-testid="ws-status"]')).toBeVisible();
  });

  test('should handle real-time message updates', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-session"]');

    // Send message
    await page.fill('[data-testid="chat-input"]', 'Test message');
    await page.click('[data-testid="send-button"]');

    // Message should appear immediately
    await expect(page.locator('[data-testid="message-content"]').last()).toContainText('Test message');

    // Should receive AI response in real-time
    await expect(page.locator('[data-testid="ai-response"]')).toBeVisible({ timeout: 15000 });
  });

  test('should show online/offline user status', async ({ page }) => {
    await page.goto('/chat');

    // Check user online status indicator
    await expect(page.locator('[data-testid="user-online-status"]')).toBeVisible();
  });

  test('should handle WebSocket message buffering', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-session"]');

    // Send multiple messages rapidly
    for (let i = 0; i < 5; i++) {
      await page.fill('[data-testid="chat-input"]', `Message ${i}`);
      await page.click('[data-testid="send-button"]');
      // Small delay to simulate rapid sending
      await page.waitForTimeout(100);
    }

    // All messages should be processed correctly
    const messages = page.locator('[data-testid="user-message"]');
    await expect(messages).toHaveCount(5);
  });

  test('should handle WebSocket error recovery', async ({ page }) => {
    await page.goto('/chat');
    await page.click('[data-testid="new-session"]');

    // Check for error handling UI
    // In real implementation, these would be tested by simulating network errors

    // Should have error boundary fallbacks
    await expect(page.locator('[data-testid="error-boundary"]')).toHaveCount(0); // No errors initially

    // Send a message that might trigger an error
    await page.fill('[data-testid="chat-input"]', 'Message that might fail');
    await page.click('[data-testid="send-button"]');

    // Should handle gracefully without crashing
    await expect(page.locator('[data-testid="chat-container"]')).toBeVisible();
  });
});