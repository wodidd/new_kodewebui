import { test, expect } from '@playwright/test';

test.describe('Complete User Flow - End to End', () => {
  test('should complete full user journey from login to logout', async ({ page }) => {
    // Step 1: Navigate to login page
    await page.goto('/auth/login');
    await expect(page).toHaveTitle(/KodeWebUI/);

    // Step 2: Login
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');

    // Wait for successful login and redirect
    await page.waitForURL('/dashboard');
    await expect(page.locator('[data-testid="user-welcome"]')).toBeVisible();

    // Step 3: Navigate to chat
    await page.click('[data-testid="nav-chat"]');
    await page.waitForURL('/chat');

    // Step 4: Create new chat session
    await page.click('[data-testid="new-session"]');
    await expect(page.locator('[data-testid="session-title"]')).toBeVisible();

    // Step 5: Select AI model
    await page.click('[data-testid="model-selector"]');
    await page.click('[data-testid="model-option-claude"]');
    await expect(page.locator('[data-testid="selected-model"]')).toContainText('Claude');

    // Step 6: Send first message
    await page.fill('[data-testid="chat-input"]', 'Hello! Can you help me understand what tools are available?');
    await page.click('[data-testid="send-button"]');

    // Wait for AI response
    await expect(page.locator('[data-testid="ai-message"]').first()).toBeVisible();

    // Step 7: Explore tools during conversation
    await page.click('[data-testid="tools-panel-toggle"]');
    await expect(page.locator('[data-testid="tools-list"]')).toBeVisible();

    // Step 8: Use a calculator tool
    await page.click('[data-testid="tool-calculator"]');
    await page.fill('[data-testid="tool-param-expression"]', '15 * 25 + 100');
    await page.click('[data-testid="tool-execute"]');

    // Wait for tool result
    await expect(page.locator('[data-testid="tool-result"]')).toBeVisible();
    await expect(page.locator('[data-testid="tool-result"]')).toContainText('475');

    // Step 9: Send follow-up message that may trigger tool suggestion
    await page.fill('[data-testid="chat-input"]', 'Can you read a file named example.txt for me?');
    await page.click('[data-testid="send-button"]');

    // Step 10: System might suggest file reading tool
    const toolSuggestion = page.locator('[data-testid="tool-suggestion"]');
    if (await toolSuggestion.isVisible()) {
      await page.click('[data-testid="tool-suggestion"]');
      await page.fill('[data-testid="tool-param-filePath"]', '/docs/example.txt');
      await page.click('[data-testid="tool-execute"]');

      await expect(page.locator('[data-testid="tool-result"]')).toBeVisible();
    }

    // Step 11: Create another session to test session switching
    await page.click('[data-testid="new-session"]');
    await page.fill('[data-testid="chat-input"]', 'This is session 2');
    await page.click('[data-testid="send-button"]');

    // Step 12: Switch back to first session
    await page.click('[data-testid="session-list"] [data-testid="session-1"]');
    await expect(page.locator('[data-testid="user-message"]')).toContainText('Hello!');

    // Step 13: Test real-time features
    await page.fill('[data-testid="chat-input"]', 'Typing');
    await expect(page.locator('[data-testid="typing-indicator"]')).toBeVisible();
    await page.fill('[data-testid="chat-input"]', '');

    // Step 14: Access dashboard
    await page.click('[data-testid="nav-dashboard"]');
    await page.waitForURL('/dashboard');
    await expect(page.locator('[data-testid="user-stats"]')).toBeVisible();

    // Step 15: Logout
    await page.click('[data-testid="user-menu"]');
    await page.click('[data-testid="logout-button"]');

    // Should redirect to login page
    await page.waitForURL('/auth/login');
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test('should handle complex multi-tool workflow', async ({ page }) => {
    // Login first
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');

    await page.goto('/chat');
    await page.click('[data-testid="new-session"]');

    // Scenario: Analyze a dataset using multiple tools
    await page.fill('[data-testid="chat-input"]', 'I need to analyze the sales data in quarterly-report.csv, calculate totals, and summarize findings');
    await page.click('[data-testid="send-button"]');

    // System might suggest file reading
    const fileSuggestion = page.locator('[data-testid="tool-suggestion-file-reader"]');
    if (await fileSuggestion.isVisible()) {
      await fileSuggestion.click();
      await page.fill('[data-testid="tool-param-filePath"]', '/data/quarterly-report.csv');
      await page.click('[data-testid="tool-execute"]');

      // Wait for file content
      await expect(page.locator('[data-testid="tool-result"]')).toBeVisible();
    }

    // Continue with calculator for analysis
    await page.click('[data-testid="tools-panel-toggle"]');
    await page.click('[data-testid="tool-calculator"]');
    await page.fill('[data-testid="tool-param-expression"]', 'SUM(sales_data)');
    await page.click('[data-testid="tool-execute"]');

    await expect(page.locator('[data-testid="tool-result"]')).toBeVisible();
  });

  test('should handle error recovery during user flow', async ({ page }) => {
    // Login
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');

    await page.goto('/chat');
    await page.click('[data-testid="new-session"]');

    // Send message that might cause an error
    await page.fill('[data-testid="chat-input"]', 'Execute invalid operation');
    await page.click('[data-testid="send-button"]');

    // Handle error gracefully (if error occurs)
    const errorMessage = page.locator('[data-testid="error-message"]');
    if (await errorMessage.isVisible()) {
      // Verify error is displayed user-friendly
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText('error');

      // Should still be able to continue using the app
      await page.fill('[data-testid="chat-input"]', 'Try again with valid input');
      await page.click('[data-testid="send-button"]');

      // App should recover and work
      await expect(page.locator('[data-testid="chat-input"]')).toBeEnabled();
    }
  });

  test('should maintain session state across page refreshes', async ({ page }) => {
    // Login
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');

    await page.goto('/chat');
    await page.click('[data-testid="new-session"]');

    // Send some messages
    await page.fill('[data-testid="chat-input"]', 'First message');
    await page.click('[data-testid="send-button"]');

    await page.fill('[data-testid="chat-input"]', 'Second message');
    await page.click('[data-testid="send-button"]');

    // Refresh page
    await page.reload();

    // Session should be maintained
    await expect(page.locator('[data-testid="user-message"]')).toContainText('First message');
    await expect(page.locator('[data-testid="user-message"]')).toContainText('Second message');
    await expect(page.locator('[data-testid="chat-input"]')).toBeEnabled();
  });

  test('should handle concurrent operations correctly', async ({ page }) => {
    // Login
    await page.goto('/auth/login');
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/dashboard');

    await page.goto('/chat');

    // Open multiple sessions quickly
    const sessionPromises = [];
    for (let i = 0; i < 3; i++) {
      sessionPromises.push(
        (async (index: number) => {
          await page.click('[data-testid="new-session"]');
          await page.fill('[data-testid="chat-input"]', `Message in session ${index}`);
          await page.click('[data-testid="send-button"]');
        })(i)
      );
    }

    // Wait for all operations to complete
    await Promise.all(sessionPromises);

    // Verify sessions were created properly
    await expect(page.locator('[data-testid="session-list"]')[0]).toBeVisible();
  });
});