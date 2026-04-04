# Dashboard MVP Design

## Summary

Build a desktop-first single-user dashboard for managing overseas business planning across hierarchical modules and submodules. The app uses a persistent left navigation tree and a focused right-side board where each submodule owns four independent task states: `top_priority`, `in_progress`, `next_up`, and `done`.

The implementation will follow the PRD's `B` path: Next.js App Router for routing and layout, API routes plus a repository layer for mutations, and client-side interaction islands for drag-and-drop, dialogs, and inline actions. Phase 1 uses SQLite through `better-sqlite3`. Phase 2 swaps the DB connection layer to Neon without changing route or UI contracts.

## Product Scope

### Included in MVP

- Desktop-first dashboard with a persistent left sidebar and a submodule board view.
- Two-level navigation for modules and submodules.
- Module CRUD: create, rename, delete.
- Submodule CRUD: create, rename, delete.
- Sidebar tree expand/collapse state persisted in the database.
- Sidebar collapse/expand at the app shell level.
- Four board sections in fixed order: top priority, in progress, next up, done.
- Drag-and-drop between sections and ordering within a section.
- Status change via menu as a non-drag fallback.
- `top_priority` constrained to a single task per submodule, with explicit replacement confirmation.
- `done` section collapsed by default and expandable on demand.
- Task fields: required title, optional note, automatic `completed_at` when moved to `done`.
- Default seeded module structure on first launch.
- Theme mode support with dark mode as the main visual baseline and light mode available via system/manual selection.

### Explicitly Out of Scope

- Authentication or multi-user support.
- Collaboration, sharing, import/export, search, tags, filters, calendar, AI assistance.
- Mobile-specific optimization beyond basic non-breaking rendering.

## Experience Design

### Visual Direction

The interface should feel restrained, dense, and operational rather than decorative. Dark mode is the primary presentation:

- Base palette: slate/zinc neutrals with high-contrast text.
- Status emphasis comes from small color accents on labels, borders, and handles rather than bright gradients or large fills.
- Panels use soft radius, low-gloss surfaces, and subtle separators.
- Typography should remain utilitarian and readable.

### Shell Layout

- Left sidebar:
  - Expanded width `240px`.
  - Collapsed width `56px`.
  - Contains app title, theme toggle, module tree, and add actions.
- Main content:
  - Header with module breadcrumb, current submodule title, and primary actions.
  - Board content showing four vertically stacked sections in PRD order.

### Sidebar Behavior

- Modules render as expandable groups.
- Submodules render as selectable leaf items.
- The active submodule is highlighted.
- Sidebar collapsed state is stored locally because it is a shell preference, not domain data.
- Tree expanded state is stored in the DB on each module record because modules are the expandable nodes in the sidebar.

### Board Behavior

- `top_priority` shows either one task card or an empty state with an add action.
- `in_progress` and `next_up` are multi-item lists.
- `done` renders as a collapsed summary row with count until the user expands it.
- Every card supports:
  - Title display.
  - Optional note preview.
  - Drag handle.
  - Status menu.
  - Edit action.
  - Delete action.

## Architecture

### High-Level Structure

- `app/`
  - App Router entrypoints and dashboard layout.
- `app/(dashboard)/layout.tsx`
  - Shared shell with sidebar and main content area.
- `app/(dashboard)/module/[id]/page.tsx`
  - Server-rendered route that loads board data for the selected submodule.
- `app/api/**`
  - JSON APIs for module, submodule, task, and UI preference mutations.
- `components/dashboard/**`
  - Presentational and interactive UI components.
- `lib/db.ts`
  - Connection and transaction boundary.
- `lib/repositories/**`
  - All SQL-backed reads and writes, isolated from route handlers.
- `lib/services/**`
  - Business rules that need cross-entity checks, especially top-priority replacement behavior.

### Rendering Strategy

- Server components load initial shell and board data for fast first render.
- Client components own drag-and-drop, dialogs, and optimistic UI updates where safe.
- Mutations go through API routes for a clear contract and easier DB portability.

### Data Access Boundary

The DB abstraction must keep SQL usage behind repository functions. Route handlers and UI should not embed SQL. The intended Neon migration requires only:

- Replacing connection/bootstrap code in `lib/db.ts`.
- Adjusting SQL syntax only where SQLite/PostgreSQL diverge.
- Keeping repository function signatures unchanged.

## Data Model

### Tables

#### `modules`

- `id INTEGER PRIMARY KEY`
- `name TEXT NOT NULL`
- `icon TEXT NOT NULL`
- `position INTEGER NOT NULL`
- `is_expanded BOOLEAN NOT NULL DEFAULT 1`
- `created_at DATETIME NOT NULL`

#### `submodules`

- `id INTEGER PRIMARY KEY`
- `module_id INTEGER NOT NULL`
- `name TEXT NOT NULL`
- `position INTEGER NOT NULL`
- `created_at DATETIME NOT NULL`

#### `tasks`

- `id INTEGER PRIMARY KEY`
- `submodule_id INTEGER NOT NULL`
- `title TEXT NOT NULL`
- `note TEXT`
- `status TEXT NOT NULL CHECK(status IN ('top_priority', 'in_progress', 'next_up', 'done'))`
- `position INTEGER NOT NULL`
- `completed_at DATETIME`
- `created_at DATETIME NOT NULL`

### Derived Rules

- Each submodule may have at most one task in `top_priority`.
- `completed_at` is set when status becomes `done`.
- `completed_at` is cleared when a task leaves `done`.
- Ordering is scoped by `(submodule_id, status)`.
- Deleting a module cascades through its submodules and tasks.
- Deleting a submodule cascades through its tasks.
- Tree expansion is persisted on `modules.is_expanded`.

## Default Seed Data

First launch seeds:

- `需求篇`
  - `用户调研`
  - `竞品分析`
  - `功能列表`
- `技术篇`
  - `架构设计`
  - `后端开发`
  - `前端开发`
- `流量篇`
  - `SEO`
  - `社媒运营`
  - `广告投放`

If the database is empty, the app creates this structure before first render and defaults the user to the first seeded submodule.

## API Design

### Module APIs

- `GET /api/modules`
  - Returns full tree for sidebar rendering.
- `POST /api/modules`
  - Creates a module with appended position.
- `PATCH /api/modules/:id`
  - Renames a module or updates `is_expanded`.
- `DELETE /api/modules/:id`
  - Deletes a module and its descendants.

### Submodule APIs

- `POST /api/submodules`
  - Creates a submodule within a module.
- `PATCH /api/submodules/:id`
  - Renames a submodule.
- `DELETE /api/submodules/:id`
  - Deletes a submodule and its tasks.

### Task APIs

- `POST /api/tasks`
  - Creates a task in a target submodule and status.
- `PATCH /api/tasks/:id`
  - Updates title, note, or status.
- `POST /api/tasks/reorder`
  - Persists drag-and-drop moves and position recalculation.
- `DELETE /api/tasks/:id`
  - Deletes a task.

### Response Shape

Mutations should return:

- Updated entity payload when only one item changes.
- Updated board snapshot when status/order changes.
- Structured validation error responses for invalid title, missing IDs, or top-priority conflicts.

## Core Interaction Rules

### Top Priority Constraint

- If a submodule has no top-priority task, creating or moving one into `top_priority` proceeds directly.
- If a top-priority task already exists, the UI opens a confirmation dialog before replacement.
- Confirmed replacement demotes the existing top-priority task to `in_progress`, then promotes the new task into `top_priority`.
- This rule is enforced in the service layer, not only in the UI.

### Done State

- Moving a task to `done` sets `completed_at` to the current timestamp.
- Moving a task out of `done` clears `completed_at`.
- The board groups `done` items under a collapsed section with an item count.

### Deletion Safeguards

- Deleting a module or submodule requires confirmation because data is cascading.
- Deleting a task requires confirmation if it has note content; otherwise a lighter confirmation is acceptable.
- If the user deletes every module, the app shows an empty workspace with a create action instead of silently reseeding.

## Error Handling

- Empty module tree after destructive actions should redirect to the next available submodule when one exists, otherwise show an empty workspace state.
- Invalid route params should render a not-found or safe redirect state rather than a blank board.
- API validation errors should surface as inline/toast feedback without breaking the shell.
- Repository failures should be logged server-side and return stable JSON error payloads.

## Testing Strategy

### Must-Cover Behavior

- Seed logic creates the default structure exactly once.
- Module and submodule CRUD maintain stable positions.
- `top_priority` single-item constraint is enforced in service logic.
- Reordering within and across statuses recalculates positions correctly.
- `completed_at` behavior is correct when entering and leaving `done`.
- Sidebar tree reads and persists module `is_expanded`.
- API routes reject invalid payloads and return consistent status codes.

### Test Layers

- Repository tests for SQL-backed data logic.
- Service tests for top-priority and status transition rules.
- Route handler tests for JSON contract and validation.
- At least one UI integration test for board rendering and collapsed done behavior.

## Delivery Plan Boundaries

The first implementation pass should deliver a fully working local MVP with seeded data, working CRUD, drag-and-drop, dark mode, and persistence. No speculative abstractions beyond the DB portability boundary should be added.
