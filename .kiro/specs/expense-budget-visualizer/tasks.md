# Implementation Plan: Expense & Budget Visualizer

## Overview

Implement a fully client-side single-page application using plain HTML, CSS, and Vanilla JavaScript. The app records expense transactions, displays a running balance, renders a scrollable history list with delete support, and draws a live pie chart of spending by category — all persisted in `localStorage`. The implementation follows the module pattern defined in the design (`Storage`, `State`, `Validator`, `Renderer`, `Chart`, `App`) inside a single IIFE in `js/app.js`.

---

## Tasks

- [x] 1. Set up project file structure and HTML skeleton
  - [x] 1.1 Create the project directory structure and `index.html`
    - Create `index.html` at the project root with the full HTML skeleton from the design: `<header>`, `<main>` containing the four `<section>` elements (balance, form, list, chart), the `<canvas id="spending-chart">`, and the `<ul id="chart-legend">` element
    - Add `<link>` to `css/styles.css` and `<script defer>` to `js/app.js`
    - Include all `aria-label`, `role`, and `aria-live` attributes as specified in the design HTML structure
    - _Requirements: 7.2, 7.3, 7.6_

  - [x] 1.2 Create `css/styles.css` with base layout and responsive grid
    - Implement mobile-first single-column `flex` layout for `<main>`
    - Add `@media (min-width: 600px)` breakpoint with two-column CSS Grid using `grid-template-areas` as specified in the design
    - Apply the WCAG AA compliant color palette from the design (body text `#1a1a1a`, labels `#333333`, error `#c0392b`, button `#2563eb`/`#ffffff`)
    - Add `:focus-visible` outline rule (`3px solid #005fcc`, `outline-offset: 2px`) for all interactive elements
    - Style the `#transaction-list` with `max-height: 300px` and `overflow-y: auto`
    - _Requirements: 2.2, 7.2, 7.4, 7.5, 7.7_

  - [x] 1.3 Create `js/app.js` with the outer IIFE and empty module stubs
    - Write the top-level IIFE wrapper
    - Declare empty object literals for `Storage`, `State`, `Validator`, `Renderer`, `Chart`, and `App` inside the IIFE
    - Add `document.addEventListener('DOMContentLoaded', () => App.init())` at the bottom of the IIFE
    - _Requirements: 7.3_

- [x] 2. Implement the `Storage` module
  - [x] 2.1 Implement `Storage.load()` and `Storage.save()`
    - Define `Storage.KEY = 'expense-budget-visualizer-transactions'`
    - Implement `Storage.load()`: reads from `localStorage`, calls `JSON.parse`, validates the result is an array where every element has a non-empty string `name`, a numeric `amount > 0`, and a `category` in `{Food, Transport, Fun}`; returns the parsed array on success or `null` on any failure (parse error, wrong type, invalid element)
    - Implement `Storage.save(transactions)`: calls `JSON.stringify` and `localStorage.setItem`; throws on failure (quota exceeded, etc.)
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [ ]* 2.2 Write property test for `Storage` — Property 1: Transaction persistence round-trip
    - **Property 1: Transaction persistence round-trip**
    - **Validates: Requirements 6.1, 6.2, 6.3**
    - Use fast-check to generate arbitrary arrays of valid `Transaction` objects (random names 1–100 chars, amounts in [0.01, 999999999.99], categories from `{Food, Transport, Fun}`)
    - Assert that `JSON.parse(JSON.stringify(arr))` produces an array deeply equal to the original, and that `Storage.load()` returns the same array after `Storage.save(arr)`

  - [ ]* 2.3 Write property test for `Storage` — Property 6: Corrupt localStorage initializes to empty state
    - **Property 6: Corrupt or invalid localStorage initializes to empty state**
    - **Validates: Requirements 6.4, 6.5**
    - Use fast-check to generate arbitrary strings (malformed JSON, valid JSON of wrong shape, arrays with invalid elements, empty strings)
    - Assert `Storage.load()` returns `null` for all non-conforming inputs without throwing

  - [ ]* 2.4 Write unit tests for `Storage.load()`
    - Test: valid JSON array → returns parsed array
    - Test: empty string / missing key → returns `null`
    - Test: malformed JSON → returns `null`
    - Test: array with missing `name` → returns `null`
    - Test: array with `amount: 0` → returns `null`
    - Test: array with unknown category → returns `null`
    - _Requirements: 6.4, 6.5_

- [x] 3. Implement the `State` module
  - [x] 3.1 Implement `State.add()`, `State.remove()`, `State.getAll()`, and `State.getTotals()`
    - Initialize `State.transactions = []`
    - Implement `State.add(transaction)`: prepends to `transactions` (newest first)
    - Implement `State.remove(id)`: filters out the matching transaction and returns it, or returns `null` if not found
    - Implement `State.getAll()`: returns a shallow copy of `transactions`
    - Implement `State.getTotals()`: sums amounts per category and computes grand total, returning `{ Food, Transport, Fun, total }`
    - _Requirements: 2.3, 3.2, 3.3, 4.1, 5.1_

  - [ ]* 3.2 Write property test for `State` — Property 4: Category totals consistent with transaction list
    - **Property 4: Category totals are consistent with the transaction list**
    - **Validates: Requirements 5.1, 5.2, 5.3, 5.6**
    - Use fast-check to generate arbitrary arrays of valid transactions
    - Assert `totals.Food + totals.Transport + totals.Fun === totals.total`
    - Assert each category total equals the sum of amounts of transactions filtered by that category

  - [ ]* 3.3 Write property test for `State` — Property 5: Delete removes exactly one transaction and keeps state consistent
    - **Property 5: Delete removes exactly one transaction and keeps state consistent**
    - **Validates: Requirements 3.2, 3.3**
    - Use fast-check to generate a non-empty array of valid transactions and pick a random `id` from it
    - Load the array into `State`, call `State.remove(id)`, assert the resulting array is exactly one element shorter, contains no element with the deleted `id`, and that `State.getTotals()` matches independent calculations from the remaining transactions

  - [ ]* 3.4 Write unit tests for `State.getTotals()`
    - Test: empty list → `{ Food: 0, Transport: 0, Fun: 0, total: 0 }`
    - Test: single Food transaction → correct Food total, others 0
    - Test: mixed categories → correct per-category sums and total
    - _Requirements: 5.1, 5.6_

- [x] 4. Implement the `Validator` module
  - [x] 4.1 Implement `Validator.validate(formData)`
    - Accept a plain object `{ itemName, amount, category }`
    - Validate `itemName`: trimmed length ≥ 1 and ≤ 100
    - Validate `amount`: parses as a finite number, ≥ 0.01, ≤ 999,999,999.99
    - Validate `category`: must be one of `"Food"`, `"Transport"`, `"Fun"`
    - Return `{ valid: true }` when all fields pass, or `{ valid: false, errors: { itemName?, amount?, category? } }` with descriptive error messages for each failing field
    - _Requirements: 1.3, 1.4_

  - [ ]* 4.2 Write property test for `Validator` — Property 2: Validator rejects all invalid inputs
    - **Property 2: Validator rejects all invalid inputs**
    - **Validates: Requirements 1.3, 1.4**
    - Use fast-check to generate form data objects where at least one field is invalid (empty/whitespace `itemName`; amount = 0, negative, > 999999999.99, or non-numeric string; category = `""`, `"Other"`, or any string not in `{Food, Transport, Fun}`)
    - Assert `Validator.validate(data).valid === false` for every generated invalid input
    - Also generate fully valid inputs and assert `{ valid: true }`

  - [ ]* 4.3 Write unit tests for `Validator.validate()`
    - Test all boundary cases from the design testing strategy: empty name, whitespace-only name, 100-char name (valid), 101-char name (invalid), amount 0 (invalid), 0.01 (valid), 999999999.99 (valid), 1000000000 (invalid), negative (invalid), non-numeric string (invalid), placeholder category (invalid), valid category, multiple invalid fields
    - _Requirements: 1.3, 1.4_

- [x] 5. Checkpoint — Core logic complete
  - Ensure all tests for `Storage`, `State`, and `Validator` pass. Ask the user if any questions arise before proceeding to the rendering layer.

- [x] 6. Implement the `Renderer` module
  - [x] 6.1 Implement `Renderer.renderBalance()`, `Renderer.clearErrors()`, `Renderer.showErrors()`, and `Renderer.resetForm()`
    - Implement `Renderer.renderBalance(transactions)`: sums all amounts, formats as `$X.XX` using `toFixed(2)`, sets `#balance-display` text content
    - Implement `Renderer.clearErrors()`: empties all `.error-msg` spans
    - Implement `Renderer.showErrors(errors)`: populates `#item-name-error`, `#amount-error`, `#category-error` spans with the corresponding error strings
    - Implement `Renderer.resetForm()`: calls `document.getElementById('transaction-form').reset()`
    - _Requirements: 1.4, 1.5, 4.1, 4.4, 4.5_

  - [x] 6.2 Implement `Renderer.renderList()`
    - Clear `#transaction-list`, then for each transaction in the array (already in reverse-insertion order from `State`) create an `<li>` containing: item name text, amount formatted as `$X.XX`, category label, and a `<button>` with a descriptive accessible label (e.g., `aria-label="Delete [name]"`) for the delete control
    - Attach a `data-id` attribute to each delete button for event delegation
    - _Requirements: 2.1, 2.3, 3.1, 3.4_

  - [ ]* 6.3 Write property test for `Renderer` — Property 3: Balance equals sum of all transaction amounts
    - **Property 3: Balance equals sum of all transaction amounts**
    - **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5**
    - Use fast-check to generate arbitrary arrays of valid transactions (including the empty array)
    - Compute the expected sum independently with `reduce`
    - Assert the balance string set on `#balance-display` equals `'$' + expectedSum.toFixed(2)`

  - [ ]* 6.4 Write property test for `Renderer` — Property 7: List rendering completeness
    - **Property 7: List rendering completeness**
    - **Validates: Requirements 2.1, 2.3, 3.1**
    - Use fast-check to generate non-empty arrays of valid transactions
    - Render the list and assert: the `<ul>` contains exactly as many `<li>` elements as transactions; each `<li>` contains the name, a currency-formatted amount, the category label, and a delete button; items appear in the same order as the input array (which is already newest-first from `State`)

  - [ ]* 6.5 Write unit tests for `Renderer.renderBalance()`
    - Test: `$0.00` when no transactions
    - Test: correct formatted string for known amounts (e.g., `$12.50`, `$1234.56`)
    - _Requirements: 4.4, 4.5_

- [x] 7. Implement the `Chart` module
  - [x] 7.1 Implement `Chart.render()`, `Chart._drawPie()`, and `Chart._drawLegend()`
    - Define `Chart.COLORS = { Food: '#FF6384', Transport: '#36A2EB', Fun: '#FFCE56' }` and `Chart.CATEGORIES = ['Food', 'Transport', 'Fun']`
    - Implement `Chart.render(transactions)`: calls `State.getTotals()` (or accepts totals), clears the canvas with `ctx.clearRect`, calls `_drawPie` and `_drawLegend`; returns early without throwing if `canvas.getContext('2d')` returns `null`
    - Implement `Chart._drawPie(ctx, totals)`: if `totals.total === 0`, draw a light-gray circle outline placeholder and return; otherwise iterate categories, skip those with 0 amount, compute `sliceAngle = (totals[cat] / totals.total) * 2 * Math.PI`, draw each arc starting at `-Math.PI / 2` (12 o'clock), center `(150, 150)`, radius `120`
    - Implement `Chart._drawLegend(totals)`: rebuild `#chart-legend` `<ul>` with one `<li>` per category showing a color swatch (inline `background-color`), the category name, and the amount formatted as `$X.XX`; always render all three categories including those with zero amount
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

  - [ ]* 7.2 Write property test for `Chart` — Property 4: Category totals consistent (legend always shows all three)
    - **Property 4: Category totals are consistent with the transaction list (legend completeness)**
    - **Validates: Requirements 5.6, 5.7**
    - Use fast-check to generate arbitrary arrays of valid transactions
    - After calling `Chart.render(transactions)`, assert the `#chart-legend` always contains exactly three `<li>` elements (one per category), each showing the correct formatted amount

- [x] 8. Implement the `App` bootstrap and event wiring
  - [x] 8.1 Implement `App.init()` — load, render, and attach event listeners
    - Implement `App.init()`:
      1. Call `Storage.load()`; if result is a valid array, call `State.transactions = result`; otherwise leave `State.transactions = []`
      2. Call `Renderer.renderBalance(State.getAll())`, `Renderer.renderList(State.getAll())`, `Chart.render(State.getAll())`
      3. Attach `submit` event listener on `#transaction-form`: call `e.preventDefault()`, read form field values, call `Validator.validate()`, on failure call `Renderer.showErrors()` and return; on success generate a transaction object with `id` via `crypto.randomUUID()` (or `Date.now().toString()` fallback), call `State.add()`, wrap `Storage.save()` in try/catch (on catch: `State.remove(id)`, `Renderer.showErrors({ general: ... })`, return), then call `Renderer.clearErrors()`, `Renderer.resetForm()`, `Renderer.renderBalance()`, `Renderer.renderList()`, `Chart.render()`
      4. Attach `click` event listener on `#transaction-list` using event delegation: if `e.target` has a `data-id` attribute, read the `id`, call `State.remove(id)`, wrap `Storage.save()` in try/catch (on catch: re-insert removed transaction via `State.add(removed)`, return), then call `Renderer.renderBalance()`, `Renderer.renderList()`, `Chart.render()`
    - _Requirements: 1.2, 1.5, 2.4, 3.2, 3.3, 3.4, 3.5, 4.2, 4.3, 5.2, 5.3, 6.1, 6.2, 6.3_

  - [ ]* 8.2 Write property test for `App` — Property 8: localStorage write failure on delete causes full rollback
    - **Property 8: localStorage write failure on delete causes full rollback**
    - **Validates: Requirements 3.5**
    - Use fast-check to generate a non-empty transaction list
    - Mock `localStorage.setItem` to throw a `DOMException`
    - Attempt to delete a random transaction via the delete event path
    - Assert `State.transactions`, the `#balance-display` text, and `Chart` category totals are all identical to their pre-delete values

  - [ ]* 8.3 Write integration / smoke tests for the full add-delete cycle
    - Test: add a transaction → verify it appears in `#transaction-list`, `#balance-display` updates, `#chart-legend` updates
    - Test: delete a transaction → verify it disappears from `#transaction-list`, balance and chart update
    - Test: reload with persisted data (pre-populate `localStorage`) → verify all components restore correctly
    - Test: reload with corrupted `localStorage` data → verify empty state is shown (`$0.00`, empty list, placeholder chart)
    - _Requirements: 2.4, 3.2, 3.3, 4.2, 4.3, 5.2, 5.3, 6.3, 6.4, 6.5_

- [ ] 9. Accessibility and cross-browser polish
  - [ ] 9.1 Verify and finalize accessibility attributes in `index.html` and `css/styles.css`
    - Confirm every `<input>` and `<select>` in `#transaction-form` has a matching `<label for="...">` element
    - Confirm all `.error-msg` spans have `role="alert"` and `aria-live="polite"`
    - Confirm the `<canvas>` has `role="img"` and a descriptive `aria-label`
    - Confirm `:focus-visible` styles are applied and visible for all interactive elements (inputs, buttons, select)
    - Confirm the layout does not produce horizontal scrolling at 320px viewport width (test with CSS `min-width` media query coverage)
    - _Requirements: 7.1, 7.4, 7.5, 7.6, 7.7_

- [~] 10. Final checkpoint — Ensure all tests pass
  - Run the full test suite (unit tests, property-based tests, integration tests). Ensure all tests pass. Ask the user if any questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at logical boundaries
- Property tests use [fast-check](https://github.com/dubzzz/fast-check) and validate universal correctness properties (Properties 1–8 from the design)
- Unit tests validate specific examples and boundary conditions
- Integration tests exercise the full add/delete cycle with a real or mocked DOM and `localStorage`
- The `State.transactions` array is always maintained in reverse-insertion order (newest first), so `Renderer.renderList` does not need to reverse it
- The `crypto.randomUUID()` fallback to `Date.now().toString()` is only needed for very old browsers; modern Chrome/Firefox/Edge/Safari all support it

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["2.1", "3.1", "4.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "3.2", "3.3", "3.4", "4.2", "4.3"] },
    { "id": 3, "tasks": ["6.1", "6.2", "7.1"] },
    { "id": 4, "tasks": ["6.3", "6.4", "6.5", "7.2"] },
    { "id": 5, "tasks": ["8.1"] },
    { "id": 6, "tasks": ["8.2", "8.3"] },
    { "id": 7, "tasks": ["9.1"] }
  ]
}
```
