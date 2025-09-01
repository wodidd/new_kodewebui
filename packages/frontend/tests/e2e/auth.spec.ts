import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('should load login page', async ({ page }) => {
    await page.goto('/auth/login');
    await expect(page).toHaveTitle(/KodeWebUI/);
  });

  test('should show login form', async ({ page }) => {
    await page.goto('/auth/login');

    // Check for login form elements
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test('should handle login form submission', async ({ page }) => {
    await page.goto('/auth/login');

    // Fill form
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');

    // Submit form
    await page.click('button[type="submit"]');

    // Should redirect or show success/error
    await expect(page).toHaveURL(/\/(dashboard|chat)/);
  });
});