import { test, expect } from '@playwright/test'

test('homepage loads correctly', async ({ page }) => {
  await page.goto('/')

  // Expect a title "to contain" a substring.
  await expect(page).toHaveTitle(/Multi-Tenant E-commerce Platform/)

  // Expect the main heading to be visible
  await expect(page.getByRole('heading', { name: 'Welcome to the Future of Commerce' })).toBeVisible()

  // Expect the Get Started button to be visible
  await expect(page.getByRole('button', { name: 'Get Started' })).toBeVisible()
})