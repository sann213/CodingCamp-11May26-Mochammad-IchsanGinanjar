# Requirements Document

## Introduction

The Expense & Budget Visualizer is a client-side web application that allows users to track personal expenses, categorize spending, and visualize their budget distribution through an interactive pie chart. The application runs entirely in the browser using HTML, CSS, and Vanilla JavaScript, with all data persisted via the browser's Local Storage API. No backend server or complex setup is required.

## Glossary

- **App**: The Expense & Budget Visualizer web application running in the browser.
- **Transaction**: A single expense entry consisting of an item name, a monetary amount, and a category.
- **Transaction_List**: The scrollable UI component that displays all recorded transactions.
- **Input_Form**: The HTML form component used to enter new transaction data.
- **Category**: A classification label for a transaction. Valid values are: Food, Transport, Fun.
- **Balance**: The computed sum of all transaction amounts currently stored.
- **Chart**: The pie chart component that visualizes spending distribution by category.
- **Local_Storage**: The browser's Web Storage API used to persist transaction data client-side.
- **Validator**: The client-side logic responsible for checking that form inputs meet required constraints before submission.

---

## Requirements

### Requirement 1: Transaction Input Form

**User Story:** As a user, I want to fill in a form with an item name, amount, and category, so that I can record a new expense transaction.

#### Acceptance Criteria

1. THE Input_Form SHALL display a text field for the item name (accepting up to 100 characters), a numeric field for the amount, and a dropdown selector for the category with the options Food, Transport, and Fun, plus an unselected placeholder option as the default.
2. WHEN the user submits the Input_Form with all fields filled and a valid positive amount, THE App SHALL add the transaction to the Transaction_List and persist it to Local_Storage.
3. WHEN the user submits the Input_Form, THE Validator SHALL verify that the item name field is not empty, the amount field contains a numeric value between 0.01 and 999,999,999.99 inclusive, and a category option other than the placeholder has been selected.
4. IF the Validator detects that any required field is empty, the amount is outside the valid range, or the category placeholder is still selected, THEN THE Input_Form SHALL display an inline validation error message adjacent to the offending field, SHALL block form submission entirely, and SHALL NOT add the transaction to the Transaction_List.
5. WHEN a transaction is successfully submitted, THE Input_Form SHALL reset all fields to their default empty state, including resetting the category dropdown to the unselected placeholder.

---

### Requirement 2: Transaction List Display

**User Story:** As a user, I want to see a scrollable list of all my recorded transactions, so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display all stored transactions, each showing the item name, amount formatted as a currency value with two decimal places and a currency symbol, and the category label.
2. WHEN the number of transactions causes the Transaction_List container to overflow its fixed-height boundary, THE Transaction_List SHALL become vertically scrollable using CSS overflow, without causing any layout shift in the Input_Form, Balance, or Chart components.
3. THE Transaction_List SHALL render transactions in reverse insertion order, with the most recently added transaction appearing as the first item at the top of the list.
4. WHEN the App loads in the browser, THE Transaction_List SHALL synchronously populate with all transactions previously persisted in Local_Storage before the first user interaction is possible.

---

### Requirement 3: Delete Transaction

**User Story:** As a user, I want to delete individual transactions from the list, so that I can correct mistakes or remove outdated entries.

#### Acceptance Criteria

1. THE Transaction_List SHALL display a clearly labeled delete control (button or icon) for each transaction entry, visually associated with that entry.
2. WHEN the user activates the delete control for a transaction, THE App SHALL remove that transaction from the Transaction_List and delete it from Local_Storage.
3. WHEN a transaction is deleted from Local_Storage, THE App SHALL recalculate and update the Balance and Chart to reflect the removal, without requiring a page reload.
4. WHEN a transaction is deleted, THE Transaction_List SHALL reflect the removal within 100 milliseconds of the user activating the delete control.
5. IF writing the updated transaction list to Local_Storage fails during a delete operation, THEN THE App SHALL retain the transaction in the Transaction_List and SHALL NOT update the Balance or Chart, leaving the UI in its pre-delete state.

---

### Requirement 4: Total Balance Display

**User Story:** As a user, I want to see my total balance at the top of the page, so that I can quickly understand my overall spending at a glance.

#### Acceptance Criteria

1. THE App SHALL display the Balance in the topmost content section of the page, above the Input_Form, Transaction_List, and Chart, as the sum of all transaction amounts.
2. WHEN a transaction is added and persisted to Local_Storage, THE App SHALL synchronously recalculate and update the Balance display in the same JavaScript execution cycle, before returning control to the browser.
3. WHEN a transaction is deleted and the updated list is persisted to Local_Storage, THE App SHALL synchronously recalculate and update the Balance display in the same JavaScript execution cycle.
4. WHEN no transactions exist, THE App SHALL display a Balance of $0.00.
5. THE App SHALL format the Balance as a non-negative currency value prefixed with a currency symbol and rounded to exactly two decimal places (e.g., $12.50).

---

### Requirement 5: Spending Distribution Chart

**User Story:** As a user, I want to see a pie chart of my spending by category, so that I can understand how my budget is distributed across Food, Transport, and Fun.

#### Acceptance Criteria

1. THE Chart SHALL render as a pie chart where each segment's arc length represents that category's total spending as a proportion of the sum of all transaction amounts across all categories.
2. WHEN a transaction is added, THE Chart SHALL update to reflect the new category distribution without requiring a page reload.
3. WHEN a transaction is deleted, THE Chart SHALL update to reflect the revised category distribution without requiring a page reload.
4. WHEN only one category has transactions, THE Chart SHALL display a full single-segment pie representing 100% for that category.
5. WHEN no transactions exist, THE Chart SHALL render as a placeholder with no segments drawn, while maintaining the chart container and legend in the layout.
6. THE Chart SHALL display a legend identifying each category (Food, Transport, Fun) by name, its associated color, and its current spending amount, including categories with a zero amount.
7. WHEN a category has a zero spending amount, THE Chart SHALL omit that category's segment from the pie but SHALL still display that category in the legend with a zero amount.

---

### Requirement 6: Data Persistence

**User Story:** As a user, I want my transactions to be saved between browser sessions, so that I do not lose my expense history when I close or refresh the page.

#### Acceptance Criteria

1. WHEN a transaction is added, THE App SHALL serialize the current transaction list as JSON and write it to Local_Storage under the fixed application-defined key `expense-budget-visualizer-transactions`.
2. WHEN a transaction is deleted, THE App SHALL serialize the updated transaction list as JSON and overwrite the existing Local_Storage entry under the same fixed key.
3. WHEN the App initializes, THE App SHALL read the transaction list from Local_Storage under the fixed key and restore all previously saved transactions into the Transaction_List, Balance, and Chart.
4. IF Local_Storage is empty or the value at the fixed key is not a JSON array where every element has a non-empty string name, a numeric amount greater than zero, and a category value of Food, Transport, or Fun, THEN THE App SHALL initialize with an empty Transaction_List, a Balance of $0.00, and the Chart rendering with no segments.
5. IF parsing the Local_Storage value throws an error or produces data that does not meet the validity criteria in criterion 4, THEN THE App SHALL initialize with the same empty state defined in criterion 4 and SHALL NOT throw an unhandled error.

---

### Requirement 7: Responsive and Accessible UI

**User Story:** As a user, I want the interface to be clean, readable, and usable across modern browsers, so that I can use the app comfortably on any device or browser.

#### Acceptance Criteria

1. THE App SHALL load without JavaScript errors and all four components (Input_Form, Balance, Transaction_List, Chart) SHALL be visible and interactive in the current stable release of Chrome, Firefox, Edge, and Safari.
2. THE App SHALL apply a single CSS file located at `css/styles.css` for all visual styling, with no inline styles used for layout or theming.
3. THE App SHALL use a single JavaScript file located at `js/app.js` for all application logic, with no additional script files.
4. WHEN the viewport width is 320px or wider, THE App SHALL adjust its layout so that all components (Input_Form, Balance, Transaction_List, Chart) remain visible and usable without horizontal scrolling.
5. THE App SHALL use text-to-background color combinations that meet the WCAG AA minimum contrast ratio of 4.5:1 for normal text throughout the interface.
6. THE Input_Form fields and controls SHALL each have a programmatically associated `<label>` element so that the form is fully navigable and operable via keyboard alone.
7. THE App SHALL display a visible focus indicator on every interactive element (inputs, buttons, dropdown) when that element receives keyboard focus.
