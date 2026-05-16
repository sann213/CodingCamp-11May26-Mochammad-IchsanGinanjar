# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a fully client-side single-page application (SPA) built with plain HTML, CSS, and Vanilla JavaScript. It requires no build tools, no frameworks, and no backend. The entire application ships as a single HTML file that references one CSS file (`css/styles.css`) and one JavaScript file (`js/app.js`).

Users can record expense transactions (name, amount, category), view a running total balance, browse a scrollable history list, delete individual entries, and see a live pie chart of spending by category. All data is persisted in the browser's `localStorage` under a fixed key so the state survives page refreshes and browser restarts.

### Key Design Decisions

- **No external libraries** — the pie chart is drawn with the native Canvas 2D API (`<canvas>`), avoiding any dependency on Chart.js or similar libraries. This keeps the bundle size at zero and removes any CDN dependency.
- **Single source of truth** — the in-memory `transactions` array is the canonical state. Every UI component reads from it; `localStorage` is a serialized mirror.
- **Synchronous state updates** — all state mutations (add, delete) complete their full cycle (update array → persist → re-render all components) within a single synchronous call stack, satisfying the requirements for immediate Balance and Chart updates.
- **Module pattern** — `app.js` is organized into clearly separated modules/namespaces (`Storage`, `State`, `Validator`, `Renderer`, `Chart`, `App`) using plain object literals and IIFEs to avoid polluting the global scope while staying framework-free.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        index.html                           │
│  ┌──────────┐  ┌──────────────┐  ┌────────────────────────┐ │
│  │ Balance  │  │  Input_Form  │  │   Transaction_List     │ │
│  │ Section  │  │  Section     │  │   Section              │ │
│  └──────────┘  └──────────────┘  └────────────────────────┘ │
│  ┌──────────────────────────────────────────────────────────┐│
│  │                   Chart Section (canvas + legend)        ││
│  └──────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
         │                        │
         ▼                        ▼
   css/styles.css            js/app.js
                                  │
          ┌───────────────────────┼───────────────────────┐
          │                       │                       │
     ┌────▼────┐           ┌──────▼──────┐         ┌─────▼─────┐
     │ Storage │           │    State    │         │ Validator │
     │ module  │           │   module   │         │  module   │
     └────┬────┘           └──────┬──────┘         └───────────┘
          │                       │
          │               ┌───────┴────────┐
          │               │                │
     ┌────▼────┐    ┌──────▼──────┐  ┌─────▼──────┐
     │  load   │    │  Renderer   │  │   Chart    │
     │  save   │    │  module     │  │   module   │
     └─────────┘    └─────────────┘  └────────────┘
```

### Data Flow

```
User Action (submit form / click delete)
        │
        ▼
   Validator.validate(formData)
        │ valid?
        ├── NO  → show inline errors, stop
        │
        └── YES
              │
              ▼
         State.add(transaction) / State.remove(id)
              │
              ├──► Storage.save(state.transactions)
              │         │ throws?
              │         ├── YES (delete path) → rollback state, stop
              │         └── NO  → continue
              │
              ├──► Renderer.renderBalance(state.transactions)
              ├──► Renderer.renderList(state.transactions)
              └──► Chart.render(state.transactions)
```

### File Structure

```
project-root/
├── index.html
├── css/
│   └── styles.css
└── js/
    └── app.js
```

---

## Components and Interfaces

### HTML Structure (`index.html`)

```html
<body>
  <header>
    <h1>Expense & Budget Visualizer</h1>
  </header>

  <main>
    <!-- Balance Section -->
    <section id="balance-section" aria-label="Total Balance">
      <h2>Total Balance</h2>
      <p id="balance-display">$0.00</p>
    </section>

    <!-- Input Form Section -->
    <section id="form-section" aria-label="Add Transaction">
      <h2>Add Transaction</h2>
      <form id="transaction-form" novalidate>
        <div class="form-group">
          <label for="item-name">Item Name</label>
          <input type="text" id="item-name" name="itemName"
                 maxlength="100" autocomplete="off" />
          <span class="error-msg" id="item-name-error" role="alert" aria-live="polite"></span>
        </div>
        <div class="form-group">
          <label for="amount">Amount</label>
          <input type="number" id="amount" name="amount"
                 min="0.01" max="999999999.99" step="0.01" />
          <span class="error-msg" id="amount-error" role="alert" aria-live="polite"></span>
        </div>
        <div class="form-group">
          <label for="category">Category</label>
          <select id="category" name="category">
            <option value="" disabled selected>Select a category</option>
            <option value="Food">Food</option>
            <option value="Transport">Transport</option>
            <option value="Fun">Fun</option>
          </select>
          <span class="error-msg" id="category-error" role="alert" aria-live="polite"></span>
        </div>
        <button type="submit">Add Transaction</button>
      </form>
    </section>

    <!-- Transaction List Section -->
    <section id="list-section" aria-label="Transaction History">
      <h2>Transaction History</h2>
      <ul id="transaction-list" aria-label="Transactions">
        <!-- populated by Renderer.renderList() -->
      </ul>
    </section>

    <!-- Chart Section -->
    <section id="chart-section" aria-label="Spending Distribution">
      <h2>Spending by Category</h2>
      <canvas id="spending-chart" width="300" height="300"
              role="img" aria-label="Pie chart of spending by category"></canvas>
      <ul id="chart-legend" aria-label="Chart legend">
        <!-- populated by Chart.render() -->
      </ul>
    </section>
  </main>
</body>
```

### JavaScript Modules (`js/app.js`)

The file is structured as a single IIFE containing named module objects:

#### `Storage` module

```js
const Storage = {
  KEY: 'expense-budget-visualizer-transactions',

  // Returns parsed array or null on failure
  load() { ... },

  // Throws if localStorage.setItem fails
  save(transactions) { ... }
};
```

| Method | Signature | Behavior |
|--------|-----------|----------|
| `load` | `() → Transaction[] \| null` | Reads and JSON-parses the stored value. Returns `null` on any error or invalid data. |
| `save` | `(Transaction[]) → void` | JSON-serializes and writes to `localStorage`. Throws on failure (quota exceeded, etc.). |

#### `State` module

```js
const State = {
  transactions: [],   // single source of truth

  add(transaction) { ... },    // prepends to array
  remove(id) { ... },          // filters out by id
  getAll() { ... },            // returns shallow copy
  getTotals() { ... }          // returns { Food, Transport, Fun, total }
};
```

| Method | Signature | Behavior |
|--------|-----------|----------|
| `add` | `(Transaction) → void` | Prepends transaction to `transactions` array (newest first). |
| `remove` | `(string id) → Transaction \| null` | Removes and returns the transaction with matching `id`, or `null` if not found. |
| `getAll` | `() → Transaction[]` | Returns a shallow copy of the array. |
| `getTotals` | `() → CategoryTotals` | Sums amounts per category and computes grand total. |

#### `Validator` module

```js
const Validator = {
  validate(formData) { ... }  // returns { valid: bool, errors: { itemName?, amount?, category? } }
};
```

| Method | Signature | Behavior |
|--------|-----------|----------|
| `validate` | `(FormData) → ValidationResult` | Checks all three fields. Returns `{ valid: true }` or `{ valid: false, errors: { ... } }`. |

Validation rules:
- `itemName`: trimmed length must be ≥ 1 and ≤ 100
- `amount`: must parse as a finite number, ≥ 0.01, ≤ 999,999,999.99
- `category`: must be one of `"Food"`, `"Transport"`, `"Fun"`

#### `Renderer` module

```js
const Renderer = {
  renderBalance(transactions) { ... },
  renderList(transactions) { ... },
  clearErrors() { ... },
  showErrors(errors) { ... },
  resetForm() { ... }
};
```

| Method | Behavior |
|--------|----------|
| `renderBalance` | Sums all amounts, formats as `$X.XX`, sets `#balance-display` text content. |
| `renderList` | Clears `#transaction-list`, then for each transaction (already in reverse-insertion order in `State`) creates and appends an `<li>` with name, formatted amount, category, and a delete `<button>`. |
| `clearErrors` | Empties all `.error-msg` spans. |
| `showErrors` | Populates the relevant `.error-msg` spans with error text. |
| `resetForm` | Calls `form.reset()` to restore all fields to defaults. |

#### `Chart` module

```js
const Chart = {
  COLORS: { Food: '#FF6384', Transport: '#36A2EB', Fun: '#FFCE56' },
  CATEGORIES: ['Food', 'Transport', 'Fun'],

  render(transactions) { ... },
  _drawPie(ctx, totals) { ... },
  _drawLegend(totals) { ... }
};
```

| Method | Behavior |
|--------|----------|
| `render` | Computes category totals, clears canvas, calls `_drawPie` and `_drawLegend`. |
| `_drawPie` | Uses Canvas 2D `arc()` to draw proportional segments. Draws a placeholder circle outline when total is 0. |
| `_drawLegend` | Rebuilds `#chart-legend` `<ul>` with one `<li>` per category showing a color swatch, name, and formatted amount. Always shows all three categories. |

#### `App` (bootstrap)

```js
const App = {
  init() {
    // 1. Load from localStorage
    // 2. Validate loaded data
    // 3. Populate State
    // 4. Render all components
    // 5. Attach event listeners
  }
};

document.addEventListener('DOMContentLoaded', () => App.init());
```

---

## Data Models

### `Transaction` object

```js
{
  id: string,        // crypto.randomUUID() or Date.now().toString() fallback
  name: string,      // 1–100 chars, trimmed
  amount: number,    // float, 0.01–999999999.99
  category: string   // 'Food' | 'Transport' | 'Fun'
}
```

### `CategoryTotals` object

```js
{
  Food: number,       // sum of amounts for Food transactions
  Transport: number,  // sum of amounts for Transport transactions
  Fun: number,        // sum of amounts for Fun transactions
  total: number       // Food + Transport + Fun
}
```

### `ValidationResult` object

```js
// Success
{ valid: true }

// Failure
{
  valid: false,
  errors: {
    itemName?: string,   // error message string
    amount?: string,
    category?: string
  }
}
```

### `localStorage` schema

- **Key**: `expense-budget-visualizer-transactions`
- **Value**: JSON-serialized `Transaction[]`
- **Example**: `[{"id":"abc123","name":"Lunch","amount":12.50,"category":"Food"}]`

### Validity criteria for loaded data

A loaded value is considered valid if and only if:
1. `JSON.parse()` succeeds without throwing
2. The result is an `Array`
3. Every element has:
   - `name`: non-empty string
   - `amount`: number > 0
   - `category`: one of `"Food"`, `"Transport"`, `"Fun"`

Any failure at any step results in the app initializing with empty state.

---

## Pie Chart Implementation (Canvas 2D)

The chart is drawn using the HTML5 `<canvas>` element and the native Canvas 2D API — no external charting library is needed.

### Drawing algorithm

```
1. Compute CategoryTotals from State
2. Clear canvas: ctx.clearRect(0, 0, width, height)
3. If total === 0:
     Draw a light-gray circle outline as placeholder
     Return
4. startAngle = -Math.PI / 2  (start at 12 o'clock)
5. For each category in ['Food', 'Transport', 'Fun']:
     if totals[category] === 0: skip
     sliceAngle = (totals[category] / totals.total) * 2 * Math.PI
     ctx.beginPath()
     ctx.moveTo(centerX, centerY)
     ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle)
     ctx.closePath()
     ctx.fillStyle = COLORS[category]
     ctx.fill()
     startAngle += sliceAngle
```

### Canvas sizing

The `<canvas>` element is given a fixed `width="300" height="300"` attribute (logical pixels). CSS may scale it visually but the drawing coordinate space remains 300×300. Center is `(150, 150)`, radius is `120`.

---

## CSS Layout Strategy (`css/styles.css`)

### Layout approach

- **Mobile-first** with a single breakpoint at `min-width: 600px`
- Below 600px: all four sections stack vertically in a single column
- At 600px+: a two-column CSS Grid layout places the form and list on the left, balance and chart on the right

```css
/* Mobile: single column */
main {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 1rem;
  max-width: 900px;
  margin: 0 auto;
}

/* Desktop: two-column grid */
@media (min-width: 600px) {
  main {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-areas:
      "balance  balance"
      "form     chart"
      "list     chart";
  }
}
```

### Transaction list scrolling

```css
#transaction-list {
  max-height: 300px;
  overflow-y: auto;
  /* No layout shift: height is fixed, overflow is contained */
}
```

### Focus indicators

```css
:focus-visible {
  outline: 3px solid #005fcc;
  outline-offset: 2px;
}
```

### Color palette (WCAG AA compliant)

| Element | Text color | Background | Contrast ratio |
|---------|-----------|------------|----------------|
| Body text | `#1a1a1a` | `#ffffff` | ≥ 12:1 |
| Labels | `#333333` | `#ffffff` | ≥ 9:1 |
| Error messages | `#c0392b` | `#ffffff` | ≥ 5.5:1 |
| Balance display | `#1a1a1a` | `#f0f4f8` | ≥ 10:1 |
| Button text | `#ffffff` | `#2563eb` | ≥ 4.6:1 |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Transaction persistence round-trip

*For any* valid array of `Transaction` objects, serializing the array to JSON with `JSON.stringify` and then deserializing it with `JSON.parse` must produce an array that is deeply equal to the original — preserving every transaction's `id`, `name`, `amount`, and `category` exactly.

**Validates: Requirements 6.1, 6.2, 6.3**

---

### Property 2: Validator rejects all invalid inputs

*For any* combination of form inputs where at least one field is invalid — including empty or whitespace-only item names, amounts outside the range [0.01, 999,999,999.99] (including zero, negative values, and non-numeric strings), or a category value not in `{Food, Transport, Fun}` — the Validator must return `{ valid: false }` and the transaction list must remain unchanged after the attempted submission.

**Validates: Requirements 1.3, 1.4**

---

### Property 3: Balance equals sum of all transaction amounts

*For any* list of transactions (including the empty list), the balance value computed by the app must equal the arithmetic sum of all transaction amounts, formatted as a string matching `$X.XX` with exactly two decimal places.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5**

---

### Property 4: Category totals are consistent with the transaction list

*For any* list of transactions, the `CategoryTotals` object returned by `State.getTotals()` must satisfy: `totals.Food + totals.Transport + totals.Fun === totals.total`, each category total must equal the sum of amounts of all transactions in that category, and the legend must display all three categories (including those with a zero amount).

**Validates: Requirements 5.1, 5.2, 5.3, 5.6**

---

### Property 5: Delete removes exactly one transaction and keeps state consistent

*For any* non-empty transaction list and any transaction `id` present in that list, after a successful delete operation: the resulting list must be exactly one element shorter, must not contain any transaction with the deleted `id`, and the balance and category totals must equal the values computed from the remaining transactions.

**Validates: Requirements 3.2, 3.3**

---

### Property 6: Corrupt or invalid localStorage initializes to empty state

*For any* value stored in `localStorage` under the app key that is not a valid JSON array of transactions — including malformed JSON strings, valid JSON of the wrong type (object, number, null), arrays containing elements with missing or invalid fields, and arrays with amounts ≤ 0 or unknown categories — the app must initialize with an empty transaction list, a balance of `$0.00`, and a chart with no segments, without throwing any unhandled error.

**Validates: Requirements 6.4, 6.5**

---

### Property 7: List rendering completeness

*For any* non-empty list of transactions, every rendered `<li>` in the transaction list must contain the transaction's item name, its amount formatted as a currency string with two decimal places and a currency symbol, its category label, and a delete button — and the items must appear in reverse insertion order (most recently added first).

**Validates: Requirements 2.1, 2.3, 3.1**

---

### Property 8: localStorage write failure on delete causes full rollback

*For any* transaction list and any simulated `localStorage.setItem` failure during a delete operation, the in-memory transaction list, the displayed balance, and the chart must all remain identical to their pre-delete state.

**Validates: Requirements 3.5**

---

## Error Handling

### localStorage write failure (add transaction)

If `Storage.save()` throws during an add operation (e.g., storage quota exceeded), the transaction must be rolled back from `State.transactions` and the UI must not update. The error is caught in the form submit handler:

```js
try {
  State.add(transaction);
  Storage.save(State.getAll());
} catch (e) {
  State.remove(transaction.id);  // rollback
  Renderer.showErrors({ general: 'Could not save. Storage may be full.' });
  return;
}
// Only reach here on success
Renderer.renderBalance(...);
Renderer.renderList(...);
Chart.render(...);
```

### localStorage write failure (delete transaction)

Per Requirement 3.5, if `Storage.save()` throws during a delete, the transaction must be re-inserted and the UI must remain unchanged:

```js
const removed = State.remove(id);
try {
  Storage.save(State.getAll());
} catch (e) {
  State.add(removed);  // rollback — re-insert at original position
  return;              // UI stays as-is
}
// Only reach here on success
Renderer.renderBalance(...);
Renderer.renderList(...);
Chart.render(...);
```

### localStorage read failure (app init)

Any error during `Storage.load()` (JSON parse error, missing key, invalid schema) is caught silently and the app initializes with empty state. No unhandled errors are thrown.

### Invalid canvas context

If `canvas.getContext('2d')` returns `null` (unsupported browser), `Chart.render()` returns early without throwing, and the chart section remains blank.

---

## Testing Strategy

### Unit Tests

Unit tests cover specific examples, edge cases, and error conditions for pure logic functions. They use no DOM and no `localStorage` (both are mocked or stubbed).

**`Validator.validate`**
- Valid input: all fields correct → `{ valid: true }`
- Empty item name → error on `itemName`
- Whitespace-only item name → error on `itemName`
- Item name exactly 100 chars → valid
- Item name 101 chars → error on `itemName`
- Amount = 0 → error on `amount`
- Amount = 0.01 → valid
- Amount = 999999999.99 → valid
- Amount = 1000000000 → error on `amount`
- Amount = negative → error on `amount`
- Amount = non-numeric string → error on `amount`
- Category = placeholder (`""`) → error on `category`
- Category = `"Food"` → valid
- Multiple invalid fields → errors on all offending fields

**`State.getTotals`**
- Empty list → `{ Food: 0, Transport: 0, Fun: 0, total: 0 }`
- Single Food transaction → correct Food total, others 0
- Mixed categories → correct per-category sums and total

**`Storage.load`**
- Valid JSON array → returns parsed array
- Empty string / missing key → returns `null`
- Malformed JSON → returns `null`
- Array with invalid element (missing `name`) → returns `null`
- Array with `amount: 0` → returns `null`
- Array with unknown category → returns `null`

**`Renderer.renderBalance`**
- `$0.00` when no transactions
- Correct formatted string for known amounts (e.g., `$12.50`, `$1,234.56`)

### Property-Based Tests

Property-based tests use [fast-check](https://github.com/dubzzz/fast-check) (a well-maintained JS PBT library) to generate random inputs and verify universal properties. Each test runs a minimum of 100 iterations. Each test is tagged with a comment referencing the design property it validates.

**Property 1 — Transaction persistence round-trip**
```
// Feature: expense-budget-visualizer, Property 1: Transaction persistence round-trip
```
Generate arbitrary arrays of valid `Transaction` objects (random names 1–100 chars, amounts in [0.01, 999999999.99], categories from the valid set). Serialize with `JSON.stringify`, parse with `JSON.parse`, validate with `Storage._isValidArray`. Assert the round-tripped array is deeply equal to the original.

**Property 2 — Validator rejects all invalid inputs**
```
// Feature: expense-budget-visualizer, Property 2: Validator rejects all invalid inputs
```
Generate form data objects where at least one field is invalid using fast-check combinators:
- Empty string or whitespace-only string for `itemName`
- Amount = 0, negative number, number > 999999999.99, or non-numeric string
- Category = `""`, `"Other"`, or any string not in `{Food, Transport, Fun}`

Assert `Validator.validate(data).valid === false` for every generated invalid input. Also generate fully valid inputs and assert `{ valid: true }`.

**Property 3 — Balance equals sum of all transaction amounts**
```
// Feature: expense-budget-visualizer, Property 3: Balance equals sum of all transaction amounts
```
Generate arbitrary arrays of valid transactions (including the empty array). Compute the expected sum independently using `reduce`. Assert the balance string returned by `Renderer.formatBalance(transactions)` equals `'$' + expectedSum.toFixed(2)`.

**Property 4 — Category totals are consistent with the transaction list**
```
// Feature: expense-budget-visualizer, Property 4: Category totals are consistent with the transaction list
```
Generate arbitrary arrays of valid transactions. Assert:
- `totals.Food + totals.Transport + totals.Fun === totals.total`
- Each category total equals the sum of amounts of transactions filtered by that category
- The legend always contains entries for all three categories

**Property 5 — Delete removes exactly one transaction and keeps state consistent**
```
// Feature: expense-budget-visualizer, Property 5: Delete removes exactly one transaction and keeps state consistent
```
Generate a non-empty array of valid transactions and pick a random `id` from it. Apply `State.remove(id)`. Assert:
- Resulting array length is `original.length - 1`
- No element in the result has the deleted `id`
- Balance and category totals computed from the result match independent calculations

**Property 6 — Corrupt localStorage initializes to empty state**
```
// Feature: expense-budget-visualizer, Property 6: Corrupt or invalid localStorage initializes to empty state
```
Generate arbitrary strings (including valid JSON of wrong shape, malformed JSON, empty strings, arrays with invalid elements). Assert `Storage.load()` returns `null` for all non-conforming inputs and that `App.init()` with such a value produces an empty transaction list, `$0.00` balance, and no chart segments.

**Property 7 — List rendering completeness**
```
// Feature: expense-budget-visualizer, Property 7: List rendering completeness
```
Generate non-empty arrays of valid transactions. Render the list. Assert:
- The rendered `<ul>` contains exactly as many `<li>` elements as there are transactions
- Each `<li>` contains the transaction's name, a currency-formatted amount, the category label, and a delete button
- The order of `<li>` elements is the reverse of the insertion order of the input array

**Property 8 — localStorage write failure on delete causes full rollback**
```
// Feature: expense-budget-visualizer, Property 8: localStorage write failure on delete causes full rollback
```
Generate a non-empty transaction list. Mock `localStorage.setItem` to throw a `DOMException`. Attempt to delete a random transaction. Assert the in-memory `State.transactions` array, the displayed balance string, and the chart category totals are all identical to their pre-delete values.

### Integration / Smoke Tests

These are example-based tests that exercise the full add/delete cycle with a real (or mocked) DOM and `localStorage`:

- Add a transaction → verify it appears in the list, balance updates, chart updates
- Delete a transaction → verify it disappears from the list, balance and chart update
- Reload with persisted data → verify all components restore correctly
- Reload with corrupted data → verify empty state is shown

### Accessibility Checks

- All form fields have associated `<label>` elements (verified by DOM query)
- All interactive elements have visible `:focus-visible` styles (verified by computed style check)
- Color contrast ratios meet WCAG AA 4.5:1 (verified manually or with axe-core)
