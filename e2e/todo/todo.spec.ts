/**
 * E2E tests for ANTHARA-97: Simple TODO app — add, complete, delete, and filter tasks.
 *
 * App selectors derived from source inspection:
 *   - Input:        aria-label="New todo" / placeholder="What needs doing?"
 *   - Add button:   role=button name="Add"
 *   - Checkbox:     aria-label="Mark "<title>" complete" / "Mark "<title>" active"
 *   - Delete btn:   aria-label="Delete <title>"
 *   - Filter btns:  role=button name="All" | "Active" | "Completed"
 *   - Counter:      .footer__count  ("N item(s) left")
 *   - Empty state:  .empty-state
 *   - Todo item:    li.todo  (completed: li.todo.todo--completed)
 *   - Persistence:  localStorage key "todos"
 */

import { test, expect, type Page } from '@playwright/test';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000';

/** Navigate to the app with a clean localStorage so each test is isolated. */
async function freshPage(page: Page): Promise<void> {
  await page.goto(BASE_URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}

/** Add a todo via the input + Enter key. */
async function addTodoByEnter(page: Page, title: string): Promise<void> {
  await page.getByLabel('New todo').fill(title);
  await page.getByLabel('New todo').press('Enter');
}

/** Add a todo via the input + "Add" button. */
async function addTodoByButton(page: Page, title: string): Promise<void> {
  await page.getByLabel('New todo').fill(title);
  await page.getByRole('button', { name: 'Add' }).click();
}

// ---------------------------------------------------------------------------
// AC-1 — Add item
// ---------------------------------------------------------------------------

test.describe('AC-1: Add item', () => {
  test('@ANTHARA-97 @AC-1 typing text and pressing Enter creates a new active todo at the top', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'First task');

    const firstItem = page.locator('li.todo').first();
    await expect(firstItem).toContainText('First task');
    // The new item must not carry the completed class
    await expect(firstItem).not.toHaveClass(/todo--completed/);
  });

  test('@ANTHARA-97 @AC-1 clicking the Add button creates a new active todo', async ({ page }) => {
    await freshPage(page);

    await addTodoByButton(page, 'Button task');

    await expect(page.locator('li.todo').first()).toContainText('Button task');
  });

  test('@ANTHARA-97 @AC-1 most recently added todo appears at the top of the list', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Older task');
    await addTodoByEnter(page, 'Newer task');

    await expect(page.locator('li.todo').first()).toContainText('Newer task');
  });

  test('@ANTHARA-97 @AC-1 empty input is rejected and adds nothing', async ({ page }) => {
    await freshPage(page);

    await page.getByLabel('New todo').press('Enter');

    await expect(page.locator('li.todo')).toHaveCount(0);
  });

  test('@ANTHARA-97 @AC-1 whitespace-only input is rejected and adds nothing', async ({ page }) => {
    await freshPage(page);

    await page.getByLabel('New todo').fill('   ');
    await page.getByLabel('New todo').press('Enter');

    await expect(page.locator('li.todo')).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// AC-2 — Complete toggle
// ---------------------------------------------------------------------------

test.describe('AC-2: Complete toggle', () => {
  test('@ANTHARA-97 @AC-2 checking the checkbox marks an item completed with strikethrough class', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Toggle me');

    const item = page.locator('li.todo').first();
    const checkbox = page.getByLabel('Mark "Toggle me" complete');

    await checkbox.check();

    await expect(checkbox).toBeChecked();
    await expect(item).toHaveClass(/todo--completed/);
  });

  test('@ANTHARA-97 @AC-2 unchecking a completed item reverts it to active', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Revert me');

    // Check then uncheck
    await page.getByLabel('Mark "Revert me" complete').check();
    await page.getByLabel('Mark "Revert me" active').uncheck();

    const item = page.locator('li.todo').first();
    await expect(item).not.toHaveClass(/todo--completed/);
    await expect(page.getByLabel('Mark "Revert me" complete')).not.toBeChecked();
  });
});

// ---------------------------------------------------------------------------
// AC-3 — Delete item
// ---------------------------------------------------------------------------

test.describe('AC-3: Delete item', () => {
  test('@ANTHARA-97 @AC-3 clicking delete removes only that item; others remain', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Keep me');
    await addTodoByEnter(page, 'Delete me');

    await page.getByRole('button', { name: 'Delete Delete me' }).click();

    await expect(page.locator('li.todo')).toHaveCount(1);
    await expect(page.locator('li.todo').first()).toContainText('Keep me');
  });

  test('@ANTHARA-97 @AC-3 deleting the only item leaves an empty list', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Solo task');
    await page.getByRole('button', { name: 'Delete Solo task' }).click();

    await expect(page.locator('li.todo')).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// AC-4 — Filter
// ---------------------------------------------------------------------------

test.describe('AC-4: Filter', () => {
  test('@ANTHARA-97 @AC-4 All filter is selected by default', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Any task');

    const allButton = page.getByRole('button', { name: 'All' });
    await expect(allButton).toHaveAttribute('aria-pressed', 'true');
  });

  test('@ANTHARA-97 @AC-4 Active filter shows only incomplete todos', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Active task');
    await addTodoByEnter(page, 'Done task');
    await page.getByLabel('Mark "Done task" complete').check();

    await page.getByRole('button', { name: 'Active' }).click();

    await expect(page.locator('li.todo')).toHaveCount(1);
    await expect(page.locator('li.todo').first()).toContainText('Active task');
  });

  test('@ANTHARA-97 @AC-4 Completed filter shows only completed todos', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Active task');
    await addTodoByEnter(page, 'Done task');
    await page.getByLabel('Mark "Done task" complete').check();

    await page.getByRole('button', { name: 'Completed' }).click();

    await expect(page.locator('li.todo')).toHaveCount(1);
    await expect(page.locator('li.todo').first()).toContainText('Done task');
  });

  test('@ANTHARA-97 @AC-4 All filter shows both active and completed todos', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Active task');
    await addTodoByEnter(page, 'Done task');
    await page.getByLabel('Mark "Done task" complete').check();

    // All is the default; verify it shows both
    await expect(page.locator('li.todo')).toHaveCount(2);
  });

  test('@ANTHARA-97 @AC-4 clicking a filter button marks it as pressed', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'A task');

    await page.getByRole('button', { name: 'Completed' }).click();

    await expect(page.getByRole('button', { name: 'Completed' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('button', { name: 'Active' })).toHaveAttribute('aria-pressed', 'false');
  });
});

// ---------------------------------------------------------------------------
// AC-5 — Empty state
// ---------------------------------------------------------------------------

test.describe('AC-5: Empty state', () => {
  test('@ANTHARA-97 @AC-5 a friendly message is shown when no todos exist', async ({ page }) => {
    await freshPage(page);

    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.empty-state')).toContainText('Nothing here yet');
  });

  test('@ANTHARA-97 @AC-5 empty-state message shown when Active filter has no matches', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Done task');
    await page.getByLabel('Mark "Done task" complete').check();

    await page.getByRole('button', { name: 'Active' }).click();

    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.empty-state')).toContainText('No active tasks');
  });

  test('@ANTHARA-97 @AC-5 empty-state message shown when Completed filter has no matches', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Active task');

    await page.getByRole('button', { name: 'Completed' }).click();

    await expect(page.locator('.empty-state')).toBeVisible();
    await expect(page.locator('.empty-state')).toContainText('No completed tasks');
  });
});

// ---------------------------------------------------------------------------
// AC-6 — Active counter
// ---------------------------------------------------------------------------

test.describe('AC-6: Active counter', () => {
  test('@ANTHARA-97 @AC-6 counter reflects number of active items after adds', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Task one');
    await addTodoByEnter(page, 'Task two');

    await expect(page.locator('.footer__count')).toContainText('2 items left');
  });

  test('@ANTHARA-97 @AC-6 counter uses singular "item" when exactly 1 active todo remains', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Only task');

    await expect(page.locator('.footer__count')).toContainText('1 item left');
  });

  test('@ANTHARA-97 @AC-6 counter decrements when an item is completed', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Task one');
    await addTodoByEnter(page, 'Task two');
    await page.getByLabel('Mark "Task two" complete').check();

    await expect(page.locator('.footer__count')).toContainText('1 item left');
  });

  test('@ANTHARA-97 @AC-6 counter increments when a completed item is unchecked', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Task one');
    await page.getByLabel('Mark "Task one" complete').check();
    await page.getByLabel('Mark "Task one" active').uncheck();

    await expect(page.locator('.footer__count')).toContainText('1 item left');
  });
});

// ---------------------------------------------------------------------------
// AC-7 — Persistence
// ---------------------------------------------------------------------------

test.describe('AC-7: Persistence', () => {
  test('@ANTHARA-97 @AC-7 todos persist across a full page reload', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Persist me');
    await addTodoByEnter(page, 'Persist me too');

    await page.reload();

    await expect(page.locator('li.todo')).toHaveCount(2);
    await expect(page.locator('li.todo').nth(0)).toContainText('Persist me too');
    await expect(page.locator('li.todo').nth(1)).toContainText('Persist me');
  });

  test('@ANTHARA-97 @AC-7 completed state is preserved across a page reload', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Complete and reload');
    await page.getByLabel('Mark "Complete and reload" complete').check();

    await page.reload();

    await expect(page.locator('li.todo').first()).toHaveClass(/todo--completed/);
  });
});

// ---------------------------------------------------------------------------
// AC-8 — Input reset
// ---------------------------------------------------------------------------

test.describe('AC-8: Input reset', () => {
  test('@ANTHARA-97 @AC-8 input is cleared after a successful add via Enter', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Clear me');

    await expect(page.getByLabel('New todo')).toHaveValue('');
  });

  test('@ANTHARA-97 @AC-8 input is cleared after a successful add via Add button', async ({ page }) => {
    await freshPage(page);

    await addTodoByButton(page, 'Clear via button');

    await expect(page.getByLabel('New todo')).toHaveValue('');
  });

  test('@ANTHARA-97 @AC-8 input is re-focused after a successful add', async ({ page }) => {
    await freshPage(page);

    await addTodoByEnter(page, 'Focus check');

    await expect(page.getByLabel('New todo')).toBeFocused();
  });
});
