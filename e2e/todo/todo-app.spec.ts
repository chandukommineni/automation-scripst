/**
 * E2E tests for ANTHARA-97: Simple TODO app — add, complete, delete, and filter tasks
 * Jira: https://anthara.atlassian.net/browse/ANTHARA-97
 * App repo: https://github.com/chandukommineni/todo (branch: feat/anthara-97-todo-app)
 *
 * Authored from ACs + source inspection. NOT executed — run with:
 *   npm ci && npx playwright install && npx playwright test
 *
 * Selectors derived from the real component aria attributes:
 *   - Input:           aria-label="New todo"
 *   - Add button:      role=button name="Add"
 *   - Todo checkbox:   aria-label="Mark "<title>" complete|active"
 *   - Delete button:   aria-label="Delete <title>"
 *   - Filter buttons:  role=button name="All|Active|Completed" (aria-pressed)
 *   - Counter:         text "N item(s) left"
 *   - Empty state:     text (message varies by filter)
 */

import { test, expect, type Page } from '@playwright/test';

// ── Helpers ────────────────────────────────────────────────────────────────────

/** Fill the New-todo input and submit via Enter. */
async function addViaEnter(page: Page, title: string): Promise<void> {
  await page.getByLabel('New todo').fill(title);
  await page.getByLabel('New todo').press('Enter');
}

/** Fill the New-todo input and submit by clicking the "Add" button. */
async function addViaButton(page: Page, title: string): Promise<void> {
  await page.getByLabel('New todo').fill(title);
  await page.getByRole('button', { name: 'Add' }).click();
}

// ── Suite ──────────────────────────────────────────────────────────────────────

test.describe('ANTHARA-97 — TODO App', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate first so we own the origin, then wipe any persisted state.
    await page.goto('/');
    await page.evaluate(() => window.localStorage.clear());
    // Reload so the app boots clean with empty storage.
    await page.reload();
  });

  // ── AC-1: Add item ───────────────────────────────────────────────────────────

  test(
    'adds a new active todo via Enter key',
    { tag: ['@ANTHARA-97', '@AC-1'] },
    async ({ page }) => {
      await addViaEnter(page, 'buy milk');
      await expect(page.getByText('buy milk')).toBeVisible();
      // Checkbox defaults to unchecked (active)
      await expect(page.getByLabel('Mark "buy milk" complete')).not.toBeChecked();
    },
  );

  test(
    'adds a new active todo via "Add" button click',
    { tag: ['@ANTHARA-97', '@AC-1'] },
    async ({ page }) => {
      await addViaButton(page, 'send invoice');
      await expect(page.getByText('send invoice')).toBeVisible();
      await expect(page.getByLabel('Mark "send invoice" complete')).not.toBeChecked();
    },
  );

  test(
    'newly added todo appears at the top of the list',
    { tag: ['@ANTHARA-97', '@AC-1'] },
    async ({ page }) => {
      await addViaEnter(page, 'first task');
      await addViaEnter(page, 'second task');
      const items = page.getByRole('listitem');
      await expect(items.first()).toContainText('second task');
      await expect(items.nth(1)).toContainText('first task');
    },
  );

  test(
    'empty input is rejected — no todo is created',
    { tag: ['@ANTHARA-97', '@AC-1'] },
    async ({ page }) => {
      await page.getByLabel('New todo').press('Enter');
      await expect(page.getByRole('listitem')).toHaveCount(0);
      await expect(
        page.getByText('Nothing here yet — add your first task.'),
      ).toBeVisible();
    },
  );

  test(
    'whitespace-only input is rejected — no todo is created',
    { tag: ['@ANTHARA-97', '@AC-1'] },
    async ({ page }) => {
      await page.getByLabel('New todo').fill('   ');
      await page.getByLabel('New todo').press('Enter');
      await expect(page.getByRole('listitem')).toHaveCount(0);
      await expect(
        page.getByText('Nothing here yet — add your first task.'),
      ).toBeVisible();
    },
  );

  // ── AC-2: Complete toggle ────────────────────────────────────────────────────

  test(
    'clicking checkbox marks an active todo as completed',
    { tag: ['@ANTHARA-97', '@AC-2'] },
    async ({ page }) => {
      await addViaEnter(page, 'call dentist');
      await page.getByLabel('Mark "call dentist" complete').check();
      await expect(page.getByLabel('Mark "call dentist" active')).toBeChecked();
    },
  );

  test(
    'clicking checkbox on a completed todo toggles it back to active',
    { tag: ['@ANTHARA-97', '@AC-2'] },
    async ({ page }) => {
      await addViaEnter(page, 'call dentist');
      await page.getByLabel('Mark "call dentist" complete').check();
      await page.getByLabel('Mark "call dentist" active').uncheck();
      await expect(
        page.getByLabel('Mark "call dentist" complete'),
      ).not.toBeChecked();
    },
  );

  test(
    'completed todo is rendered with strikethrough style',
    { tag: ['@ANTHARA-97', '@AC-2'] },
    async ({ page }) => {
      await addViaEnter(page, 'call dentist');
      await page.getByLabel('Mark "call dentist" complete').check();
      const todoItem = page
        .getByRole('listitem')
        .filter({ hasText: 'call dentist' });
      await expect(todoItem).toHaveClass(/todo--completed/);
    },
  );

  test(
    'toggling one todo does not affect other todos',
    { tag: ['@ANTHARA-97', '@AC-2'] },
    async ({ page }) => {
      await addViaEnter(page, 'buy milk');
      await addViaEnter(page, 'call dentist');
      await page.getByLabel('Mark "buy milk" complete').check();
      // The other todo must remain unchanged (active)
      await expect(
        page.getByLabel('Mark "call dentist" complete'),
      ).not.toBeChecked();
    },
  );

  // ── AC-3: Delete item ────────────────────────────────────────────────────────

  test(
    'delete control removes only the targeted todo',
    { tag: ['@ANTHARA-97', '@AC-3'] },
    async ({ page }) => {
      await addViaEnter(page, 'buy milk');
      await addViaEnter(page, 'call dentist');
      await page.getByLabel('Delete buy milk').click();
      await expect(page.getByText('buy milk')).not.toBeVisible();
      await expect(page.getByText('call dentist')).toBeVisible();
    },
  );

  test(
    'deleting the last todo restores the empty-state message',
    { tag: ['@ANTHARA-97', '@AC-3'] },
    async ({ page }) => {
      await addViaEnter(page, 'only task');
      await page.getByLabel('Delete only task').click();
      await expect(
        page.getByText('Nothing here yet — add your first task.'),
      ).toBeVisible();
      await expect(page.getByRole('listitem')).toHaveCount(0);
    },
  );

  // ── AC-4: Filter ─────────────────────────────────────────────────────────────

  test(
    '"All" filter is selected by default on first load',
    { tag: ['@ANTHARA-97', '@AC-4'] },
    async ({ page }) => {
      await addViaEnter(page, 'a task');
      await expect(
        page.getByRole('button', { name: 'All' }),
      ).toHaveAttribute('aria-pressed', 'true');
      await expect(
        page.getByRole('button', { name: 'Active' }),
      ).toHaveAttribute('aria-pressed', 'false');
      await expect(
        page.getByRole('button', { name: 'Completed' }),
      ).toHaveAttribute('aria-pressed', 'false');
    },
  );

  test(
    '"Active" filter shows only incomplete todos',
    { tag: ['@ANTHARA-97', '@AC-4'] },
    async ({ page }) => {
      await addViaEnter(page, 'active task');
      await addViaEnter(page, 'done task');
      await page.getByLabel('Mark "done task" complete').check();
      await page.getByRole('button', { name: 'Active' }).click();
      await expect(page.getByText('active task')).toBeVisible();
      await expect(page.getByText('done task')).not.toBeVisible();
    },
  );

  test(
    '"Completed" filter shows only completed todos',
    { tag: ['@ANTHARA-97', '@AC-4'] },
    async ({ page }) => {
      await addViaEnter(page, 'active task');
      await addViaEnter(page, 'done task');
      await page.getByLabel('Mark "done task" complete').check();
      await page.getByRole('button', { name: 'Completed' }).click();
      await expect(page.getByText('done task')).toBeVisible();
      await expect(page.getByText('active task')).not.toBeVisible();
    },
  );

  test(
    '"All" filter shows every todo',
    { tag: ['@ANTHARA-97', '@AC-4'] },
    async ({ page }) => {
      await addViaEnter(page, 'active task');
      await addViaEnter(page, 'done task');
      await page.getByLabel('Mark "done task" complete').check();
      await page.getByRole('button', { name: 'Active' }).click();
      await page.getByRole('button', { name: 'All' }).click();
      await expect(page.getByText('active task')).toBeVisible();
      await expect(page.getByText('done task')).toBeVisible();
    },
  );

  // ── AC-5: Empty state ────────────────────────────────────────────────────────

  test(
    'friendly empty-state message is shown when no todos exist',
    { tag: ['@ANTHARA-97', '@AC-5'] },
    async ({ page }) => {
      await expect(
        page.getByText('Nothing here yet — add your first task.'),
      ).toBeVisible();
    },
  );

  test(
    'filter-aware empty-state is shown when Active filter has no matches',
    { tag: ['@ANTHARA-97', '@AC-5'] },
    async ({ page }) => {
      await addViaEnter(page, 'finished task');
      await page.getByLabel('Mark "finished task" complete').check();
      await page.getByRole('button', { name: 'Active' }).click();
      await expect(
        page.getByText('No active tasks — nicely done!'),
      ).toBeVisible();
    },
  );

  test(
    'filter-aware empty-state is shown when Completed filter has no matches',
    { tag: ['@ANTHARA-97', '@AC-5'] },
    async ({ page }) => {
      await addViaEnter(page, 'pending task');
      await page.getByRole('button', { name: 'Completed' }).click();
      await expect(page.getByText('No completed tasks yet.')).toBeVisible();
    },
  );

  // ── AC-6: Active counter ─────────────────────────────────────────────────────

  test(
    'counter shows the correct active count after adding todos',
    { tag: ['@ANTHARA-97', '@AC-6'] },
    async ({ page }) => {
      await addViaEnter(page, 'task one');
      await addViaEnter(page, 'task two');
      await expect(page.getByText('2 items left')).toBeVisible();
    },
  );

  test(
    'counter uses singular "item" when exactly one todo is active',
    { tag: ['@ANTHARA-97', '@AC-6'] },
    async ({ page }) => {
      await addViaEnter(page, 'solo task');
      await expect(page.getByText('1 item left')).toBeVisible();
    },
  );

  test(
    'counter decrements when a todo is toggled to completed',
    { tag: ['@ANTHARA-97', '@AC-6'] },
    async ({ page }) => {
      await addViaEnter(page, 'task one');
      await addViaEnter(page, 'task two');
      await page.getByLabel('Mark "task one" complete').check();
      await expect(page.getByText('1 item left')).toBeVisible();
    },
  );

  test(
    'counter reflects total active count regardless of active filter',
    { tag: ['@ANTHARA-97', '@AC-6'] },
    async ({ page }) => {
      await addViaEnter(page, 'active task');
      await addViaEnter(page, 'done task');
      await page.getByLabel('Mark "done task" complete').check();
      // Switch to Completed — only 1 completed item visible, but 1 active remains
      await page.getByRole('button', { name: 'Completed' }).click();
      await expect(page.getByText('1 item left')).toBeVisible();
    },
  );

  test(
    'counter decrements when an active todo is deleted',
    { tag: ['@ANTHARA-97', '@AC-6'] },
    async ({ page }) => {
      await addViaEnter(page, 'task one');
      await addViaEnter(page, 'task two');
      await page.getByLabel('Delete task one').click();
      await expect(page.getByText('1 item left')).toBeVisible();
    },
  );

  // ── AC-7: Persistence ────────────────────────────────────────────────────────

  test(
    'todos persist across a full page reload',
    { tag: ['@ANTHARA-97', '@AC-7'] },
    async ({ page }) => {
      await addViaEnter(page, 'persistent task');
      await addViaEnter(page, 'another task');
      await page.getByLabel('Mark "another task" complete').check();

      await page.reload();

      await expect(page.getByText('persistent task')).toBeVisible();
      await expect(page.getByText('another task')).toBeVisible();
      // Completed state must survive reload
      await expect(
        page.getByLabel('Mark "another task" active'),
      ).toBeChecked();
    },
  );

  test(
    'todo order (newest-first) is preserved after reload',
    { tag: ['@ANTHARA-97', '@AC-7'] },
    async ({ page }) => {
      await addViaEnter(page, 'first added');
      await addViaEnter(page, 'second added');

      await page.reload();

      const items = page.getByRole('listitem');
      await expect(items.first()).toContainText('second added');
      await expect(items.nth(1)).toContainText('first added');
    },
  );

  // ── AC-8: Input reset ────────────────────────────────────────────────────────

  test(
    'input value is cleared after a successful add',
    { tag: ['@ANTHARA-97', '@AC-8'] },
    async ({ page }) => {
      await page.getByLabel('New todo').fill('a task');
      await page.getByLabel('New todo').press('Enter');
      await expect(page.getByLabel('New todo')).toHaveValue('');
    },
  );

  test(
    'input is focused after a successful add',
    { tag: ['@ANTHARA-97', '@AC-8'] },
    async ({ page }) => {
      await page.getByLabel('New todo').fill('a task');
      await page.getByLabel('New todo').press('Enter');
      await expect(page.getByLabel('New todo')).toBeFocused();
    },
  );
});
