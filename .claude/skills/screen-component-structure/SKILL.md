---
name: screen-component-structure
description: Create or modify React screens using the repository's required ScreenName/index.js and config/index.js folder structure, with a consistent declaration, state, query, function, and effect order.
---

# Screen Component Structure

## When to use this skill

Use this skill whenever creating a new screen, adding a screen-level component, or substantially modifying an existing screen component in this repository.

Before implementing:
1. Inspect nearby screens and follow the repository's actual naming, imports, API, and UI component conventions.
2. Check whether the requested screen already exists. Extend it instead of creating a duplicate.
3. Keep the implementation limited to the approved scope of work and the requested feature.
4. Do not introduce advanced architecture or unrelated refactoring just to follow this structure.

## Required folder structure

Each screen must have its own folder. The folder name must clearly identify the screen.

```text
ScreenName/
├── index.js
└── config/
    └── index.js
```

Use the actual screen name in place of `ScreenName`.

## Responsibilities of each file

### `ScreenName/config/index.js`

Keep screen configuration in this file, including:
- Table column definitions.
- Screen-specific configuration variables and constants.
- Static configuration objects used by the screen.

Keep configuration out of the main component when it does not depend on component state or runtime values.

Do not move values into config if they depend on hooks, props that change at runtime, API response data, or component state. Keep those values in the component or derive them where they are used.

Example:

```js
// ScreenName/config/index.js

export const columns = [
  // Define the screen's table columns here.
];

export const screenConfig = {
  // Define screen-specific static configuration here.
};
```

Use the project's existing export style if it differs from this example.

### `ScreenName/index.js`

The main screen component must keep its declarations above the component's `return` and follow this order:

1. **Variable declarations**
   - Imports.
   - Static values and constants.
   - Values derived from props or other non-hook expressions, where appropriate.

2. **State initialization**
   - Initialize component state using `useState`.
   - Keep related state together where practical.
   - Avoid unnecessary, duplicate, or temporary state.

3. **API queries**
   - Declare API data queries using the project's existing `useQuery` pattern.
   - Keep query keys, query functions, parameters, and enabled conditions clear.
   - Prevent unnecessary or duplicate API calls.
   - Follow the existing React Query version and conventions in the repository.

4. **Functions**
   - Declare event handlers and other component functions.
   - Keep functions focused and use meaningful names.
   - Reuse existing helpers and avoid duplicate logic.

5. **`useEffect` hooks**
   - Place `useEffect` hooks after the function declarations and immediately before the component's `return` section.
   - Check dependencies carefully.
   - Use effects only for required side effects.
   - Prevent repeated state updates and duplicate API calls.

6. **Return JSX**
   - Render the screen after all declarations, queries, functions, and effects.

## Main component template

Use this as an ordering reference, not as a requirement to add every item to every screen. Include only what the screen needs.

```jsx
import React, { useEffect, useState } from "react";
import { useQuery } from "react-query";
import { columns, screenConfig } from "./config";

const ScreenName = () => {
  // 1. Variable declarations
  const pageTitle = "Screen Name";

  // 2. State initialization
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState({});

  // 3. API queries using useQuery
  const { data, isLoading, refetch } = useQuery(
    ["screen-data", page, filters],
    () => fetchScreenData({ page, filters })
  );

  // 4. Functions
  const handleSearch = (value) => {
    setFilters((previous) => ({
      ...previous,
      search: value,
    }));
  };

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
  };

  // 5. useEffect hooks — keep these last before return
  useEffect(() => {
    // Add only required side effects.
  }, []);

  // 6. Return JSX
  return (
    <div>
      {/* Screen UI */}
    </div>
  );
};

export default ScreenName;
```

Adapt imports, `useQuery` syntax, API functions, pagination, and JSX to the actual project. Do not copy placeholder API names or add unused code.

## Important React rules

- Follow the order above for the screen component's code sections.
- React hooks (`useState`, `useQuery`, `useEffect`, and other hooks) must be called at the top level of the component or custom hook, never inside conditions, loops, or nested functions.
- Keep all hooks before the return; do not put hooks inside event handlers.
- `useEffect` is the final logic section before the return, but do not move a hook there if doing so would violate an existing dependency or project convention.
- Do not use `useEffect` to calculate values that can be derived during rendering.
- Do not use `useEffect` as a substitute for a user-triggered event handler.
- Ensure query keys include the changing values that identify the requested data.
- Use the existing API service layer and existing `useQuery` conventions. Do not invent endpoints.
- Handle loading, empty, and error states where applicable.
- Keep the file readable. Extract genuinely large or reusable UI sections into separate components when needed, while preserving the required screen folder structure.

## Completion checklist

- [ ] Screen has its own named folder.
- [ ] Main component is in `ScreenName/index.js`.
- [ ] Screen configuration and table columns are in `ScreenName/config/index.js`.
- [ ] Main component sections follow the required order.
- [ ] Hooks are called legally at the top level.
- [ ] API queries follow existing `useQuery` patterns.
- [ ] Effects have correct dependencies and do not cause duplicate calls.
- [ ] No unrelated features or architecture changes were introduced.
- [ ] Relevant lint, test, or build checks have been run, or any limitation is reported.

## Core instruction

For every screen, follow the `ScreenName/index.js` and `ScreenName/config/index.js` structure. In the main component, keep variable declarations first, state initialization second, `useQuery` API queries third, functions fourth, `useEffect` hooks last before `return`, and JSX return last. Follow existing repository conventions wherever implementation details are not specified here.
