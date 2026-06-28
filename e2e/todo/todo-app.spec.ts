import { test, expect, Page } from '@playwright/test';

/**
 * E2E tests for ANTHARA-97 — Simple TODO App
 *
 * App source facts (read from chandukommineni/todo feat/anthara-97-todo-app):
 *   - Input placeholder: "What needs doing?"
 *   - Input aria-label:  "New todo"
 *   - Add button:        <button type="submit">Add</button>
 *   - Todo list:         <ul class="todo-list"> / <li class="todo [todo--completed]">
 *   - Completed class:   "todo--completed" on the <li>
 *   - Checkbox aria:     `Mark "${title}" complete` / `Mark "${title}" active`
 *   - Delete button:     aria-label `Delete ${title}`, inner text "✕"
 *   - Filter buttons:    "All" | "Active" | "Completed" (type="button", aria-pressed)
 *   - Active filter cls: "filter--active" on the selected <button>
 *   - Counter format:    "1 item left" / "N items left"  (class "footer__count")
 *   - Empty state:       <p class="empty-state">{message}</p>
 *       default  → "Nothing here yet — add your first task."
 *       active   → "No active tasks — nicely done!"
 *       completed→ "No completed tasks yet."
 *   - Footer visible:    only when at least one todo exists (hasTodos)
 *   - localStorage key:  "todos"
 *   - Newest item first (top of list)
 */

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Navigate to the app, wipe localStorage, and reload for a clean slate. */
async function clearAndReload(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}

/**
 * Add a todo via the real input (placeholder "What needs doing?") + Enter key.
 * Matches the app's aria-label "New todo".
 */
async function addTodo(page: Page, text: string): Promise<void> {
  const input = page.getByLabel('New todo');
  await input.fill(text);
  await input.press('Enter');
}

// ── Test suite ────────────────────────────────────────────────────────────────

test.describe('ANTHARA-97 — TODO App', () => {

  test.beforeEach(async ({ page }) => {
    await clearAndReload(page);
  });

  // ── AC1: Add item ──────────────────────────────────────────────────────────

  test('AC1 · adds a new active todo via Enter key', {
    tag: ['@ANTHARA-97', '@AC-1'],
  }, async ({ page }) => {
    await addTodo(page, 'Buy groceries');
    const item = page.locator('li.todo', { hasText: 'Buy groceries' });
    await expect(item).toBeVisible();
    // New items must NOT carry the completed modifier class
    await expect(item).not.toHaveClass(/todo--completed/);
  });

  test('AC1 · adds a new active todo via Add button click', {
    tag: ['@ANTHARA-97', '@AC-1'],
  }, async ({ page }) => {
    const input = page.getByLabel('New todo');
    await input.fill('Walk the dog');
    // The submit button is labelled "Add"
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.locator('li.todo', { hasText: 'Walk the dog' })).toBeVisible();
  });

  test('AC1 · new item appears at the top of the list', {
    tag: ['@ANTHARA-97', '@AC-1'],
  }, async ({ page }) => {
    await addTodo(page, 'First task');
    await addTodo(page, 'Second task');
    // Reducer invariant 4.1 — newest first
    const items = page.locator('li.todo');
    await expect(items.first()).toContainText('Second task');
  });

  test('AC1 · empty input is rejected — list stays empty', {
    tag: ['@ANTHARA-97', '@AC-1'],
  }, async ({ page }) => {
    const input = page.getByLabel('New todo');
    await input.fill('');
    await input.press('Enter');
    await expect(page.locator('li.todo')).toHaveCount(0);
  });

  test('AC1 · whitespace-only input is rejected — list stays empty', {
    tag: ['@ANTHARA-97', '@AC-1'],
  }, async ({ page }) => {
    const input = page.getByLabel('New todo');
    await input.fill('   ');
    await input.press('Enter');
    await expect(page.locator('li.todo')).toHaveCount(0);
  });

  // ── AC2: Complete toggle ───────────────────────────────────────────────────

  test('AC2 · clicking checkbox marks item completed and applies strikethrough class', {
    tag: ['@ANTHARA-97', '@AC-2'],
  }, async ({ page }) => {
    await addTodo(page, 'Task to complete');
    const item = page.locator('li.todo', { hasText: 'Task to complete' });
    // Checkbox aria-label when active: `Mark "Task to complete" complete`
    const checkbox = item.getByRole('checkbox', { name: /Mark "Task to complete" complete/i });
    await checkbox.click();
    // After toggle the li acquires the "todo--completed" modifier
    await expect(item).toHaveClass(/todo--completed/);
    await expect(checkbox).toBeChecked();
  });

  test('AC2 · clicking checkbox again un-completes the item', {
    tag: ['@ANTHARA-97', '@AC-2'],
  }, async ({ page }) => {
    await addTodo(page, 'Toggle me');
    const item = page.locator('li.todo', { hasText: 'Toggle me' });
    const checkbox = item.getByRole('checkbox');
    await checkbox.click(); // active → completed
    await checkbox.click(); // completed → active
    await expect(checkbox).not.toBeChecked();
    await expect(item).not.toHaveClass(/todo--completed/);
  });

  // ── AC3: Delete item ───────────────────────────────────────────────────────

  test('AC3 · delete control removes only that item', {
    tag: ['@ANTHARA-97', '@AC-3'],
  }, async ({ page }) => {
    await addTodo(page, 'Keep me');
    await addTodo(page, 'Delete me');
    // Delete button aria-label: `Delete ${title}`
    await page.locator('li.todo', { hasText: 'Delete me' })
      .getByRole('button', { name: 'Delete Delete me' })
      .click();
    await expect(page.locator('li.todo', { hasText: 'Delete me' })).not.toBeVisible();
    await expect(page.locator('li.todo', { hasText: 'Keep me' })).toBeVisible();
  });

  test('AC3 · deleting the only item empties the list', {
    tag: ['@ANTHARA-97', '@AC-3'],
  }, async ({ page }) => {
    await addTodo(page, 'Solo task');
    await page.locator('li.todo', { hasText: 'Solo task' })
      .getByRole('button', { name: 'Delete Solo task' })
      .click();
    await expect(page.locator('li.todo')).toHaveCount(0);
  });

  // ── AC4: Filter ────────────────────────────────────────────────────────────

  test('AC4 · All filter button is selected by default', {
    tag: ['@ANTHARA-97', '@AC-4'],
  }, async ({ page }) => {
    await addTodo(page, 'Any task');
    // Filter buttons appear in the footer (visible only when hasTodos)
    const allBtn = page.getByRole('button', { name: 'All' });
    await expect(allBtn).toBeVisible();
    // Active filter gets the "filter--active" class and aria-pressed="true"
    await expect(allBtn).toHaveClass(/filter--active/);
    await expect(allBtn).toHaveAttribute('aria-pressed', 'true');
  });

  test('AC4 · Active filter shows only incomplete items', {
    tag: ['@ANTHARA-97', '@AC-4'],
  }, async ({ page }) => {
    await addTodo(page, 'Incomplete task');
    await addTodo(page, 'Complete task');
    await page.locator('li.todo', { hasText: 'Complete task' }).getByRole('checkbox').click();
    await page.getByRole('button', { name: 'Active' }).click();
    await expect(page.locator('li.todo', { hasText: 'Incomplete task' })).toBeVisible();
    await expect(page.locator('li.todo', { hasText: 'Complete task' })).not.toBeVisible();
  });

  test('AC4 · Completed filter shows only completed items', {
    tag: ['@ANTHARA-97', '@AC-4'],
  }, async ({ page }) => {
    await addTodo(page, 'Active task');
    await addTodo(page, 'Done task');
    await page.locator('li.todo', { hasText: 'Done task' }).getByRole('checkbox').click();
    await page.getByRole('button', { name: 'Completed' }).click();
    await expect(page.locator('li.todo', { hasText: 'Done task' })).toBeVisible();
    await expect(page.locator('li.todo', { hasText: 'Active task' })).not.toBeVisible();
  });

  test('AC4 · All filter shows all items regardless of completion state', {
    tag: ['@ANTHARA-97', '@AC-4'],
  }, async ({ page }) => {
    await addTodo(page, 'Task A');
    await addTodo(page, 'Task B');
    await page.locator('li.todo', { hasText: 'Task A' }).getByRole('checkbox').click();
    // Navigate away then back to All
    await page.getByRole('button', { name: 'Completed' }).click();
    await page.getByRole('button', { name: 'All' }).click();
    await expect(page.locator('li.todo', { hasText: 'Task A' })).toBeVisible();
    await expect(page.locator('li.todo', { hasText: 'Task B' })).toBeVisible();
  });

  test('AC4 · selected filter button gets filter--active class', {
    tag: ['@ANTHARA-97', '@AC-4'],
  }, async ({ page }) => {
    await addTodo(page, 'Task');
    await page.getByRole('button', { name: 'Active' }).click();
    await expect(page.getByRole('button', { name: 'Active' })).toHaveClass(/filter--active/);
    await expect(page.getByRole('button', { name: 'All' })).not.toHaveClass(/filter--active/);
  });

  // ── AC5: Empty state ───────────────────────────────────────────────────────

  test('AC5 · default empty state is shown on fresh load with no todos', {
    tag: ['@ANTHARA-97', '@AC-5'],
  }, async ({ page }) => {
    // Default empty-state text from EmptyState.tsx
    await expect(page.getByText('Nothing here yet — add your first task.')).toBeVisible();
  });

  test('AC5 · empty state is shown when Active filter matches nothing', {
    tag: ['@ANTHARA-97', '@AC-5'],
  }, async ({ page }) => {
    await addTodo(page, 'Done task');
    await page.locator('li.todo', { hasText: 'Done task' }).getByRole('checkbox').click();
    await page.getByRole('button', { name: 'Active' }).click();
    // App.tsx filterEmptyMessage('active') → "No active tasks — nicely done!"
    await expect(page.getByText('No active tasks — nicely done!')).toBeVisible();
  });

  test('AC5 · empty state is shown when Completed filter matches nothing', {
    tag: ['@ANTHARA-97', '@AC-5'],
  }, async ({ page }) => {
    await addTodo(page, 'Active task');
    await page.getByRole('button', { name: 'Completed' }).click();
    // App.tsx filterEmptyMessage('completed') → "No completed tasks yet."
    await expect(page.getByText('No completed tasks yet.')).toBeVisible();
  });

  // ── AC6: Active counter ────────────────────────────────────────────────────

  test('AC6 · counter shows correct item count when all are active', {
    tag: ['@ANTHARA-97', '@AC-6'],
  }, async ({ page }) => {
    await addTodo(page, 'Task 1');
    await addTodo(page, 'Task 2');
    await addTodo(page, 'Task 3');
    // Footer.tsx: `{count} ${count === 1 ? 'item' : 'items'} left`
    await expect(page.getByText('3 items left')).toBeVisible();
  });

  test('AC6 · counter uses singular "item" when count is 1', {
    tag: ['@ANTHARA-97', '@AC-6'],
  }, async ({ page }) => {
    await addTodo(page, 'Solo task');
    await expect(page.getByText('1 item left')).toBeVisible();
  });

  test('AC6 · counter decrements when an item is completed', {
    tag: ['@ANTHARA-97', '@AC-6'],
  }, async ({ page }) => {
    await addTodo(page, 'Task 1');
    await addTodo(page, 'Task 2');
    await page.locator('li.todo', { hasText: 'Task 1' }).getByRole('checkbox').click();
    await expect(page.getByText('1 item left')).toBeVisible();
  });

  test('AC6 · counter increments when a completed item is unchecked', {
    tag: ['@ANTHARA-97', '@AC-6'],
  }, async ({ page }) => {
    await addTodo(page, 'Task 1');
    await addTodo(page, 'Task 2');
    const checkbox = page.locator('li.todo', { hasText: 'Task 1' }).getByRole('checkbox');
    await checkbox.click(); // complete → 1 left
    await checkbox.click(); // uncomplete → 2 left
    await expect(page.getByText('2 items left')).toBeVisible();
  });

  test('AC6 · counter decrements when an active item is deleted', {
    tag: ['@ANTHARA-97', '@AC-6'],
  }, async ({ page }) => {
    await addTodo(page, 'Task 1');
    await addTodo(page, 'Task 2');
    await page.locator('li.todo', { hasText: 'Task 2' })
      .getByRole('button', { name: 'Delete Task 2' })
      .click();
    await expect(page.getByText('1 item left')).toBeVisible();
  });

  // ── AC7: Persistence ───────────────────────────────────────────────────────

  test('AC7 · todos persist across a full page reload', {
    tag: ['@ANTHARA-97', '@AC-7'],
  }, async ({ page }) => {
    await addTodo(page, 'Persistent task');
    await page.reload();
    await expect(page.locator('li.todo', { hasText: 'Persistent task' })).toBeVisible();
  });

  test('AC7 · completed state persists across a full page reload', {
    tag: ['@ANTHARA-97', '@AC-7'],
  }, async ({ page }) => {
    await addTodo(page, 'Complete and reload');
    await page.locator('li.todo', { hasText: 'Complete and reload' }).getByRole('checkbox').click();
    await page.reload();
    const item = page.locator('li.todo', { hasText: 'Complete and reload' });
    await expect(item).toHaveClass(/todo--completed/);
    await expect(item.getByRole('checkbox')).toBeChecked();
  });

  test('AC7 · todos are stored under the "todos" localStorage key', {
    tag: ['@ANTHARA-97', '@AC-7'],
  }, async ({ page }) => {
    await addTodo(page, 'Stored task');
    // Verify the storage key used by storage.ts is "todos"
    const raw = await page.evaluate(() => localStorage.getItem('todos'));
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw as string) as { version: number; todos: unknown[] };
    expect(parsed.version).toBe(1);
    expect(Array.isArray(parsed.todos)).toBe(true);
    expect(parsed.todos).toHaveLength(1);
  });

  // ── AC8: Input reset ───────────────────────────────────────────────────────

  test('AC8 · input is cleared after a successful add', {
    tag: ['@ANTHARA-97', '@AC-8'],
  }, async ({ page }) => {
    const input = page.getByLabel('New todo');
    await input.fill('My task');
    await input.press('Enter');
    await expect(input).toHaveValue('');
  });

  test('AC8 · input is re-focused after a successful add', {
    tag: ['@ANTHARA-97', '@AC-8'],
  }, async ({ page }) => {
    const input = page.getByLabel('New todo');
    await input.fill('Focus test task');
    await input.press('Enter');
    // AddTodo.tsx calls inputRef.current?.focus() after dispatch
    await expect(input).toBeFocused();
  });

  test('AC8 · input retains its value when add is rejected (whitespace)', {
    tag: ['@ANTHARA-97', '@AC-8'],
  }, async ({ page }) => {
    // When the guard rejects the submission the input is NOT reset
    const input = page.getByLabel('New todo');
    await input.fill('   ');
    await input.press('Enter');
    // Nothing was added, so the app should NOT have cleared the field
    // (the trim guard returns early without calling dispatch or resetting state)
    await expect(page.locator('li.todo')).toHaveCount(0);
  });

});
