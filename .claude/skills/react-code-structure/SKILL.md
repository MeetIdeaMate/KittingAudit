---
name: react-code-structure
description: Project structure rules for the React (Vite) frontend. Use this skill whenever you write or edit React code that adds a utility or helper function, creates or changes routes, or uses an Ant Design (antd) component such as Input, Select, DatePicker, Button, Modal, or Table. Also use it when the same function or UI element appears in more than one file, even if the user does not mention utils, routers, or generic components.
---

# React Code Structure

Follow these three rules for where code lives. They keep the project consistent and stop duplicate logic.

## 1. Common functions go in `utils/index.js`

If a function is used in more than one place (or clearly will be), do not define it inside a component. Put it in the `utils` folder and export it from `index.js`.

```
src/
└── utils/
    └── index.js
```

**Rules**
- Check `utils/index.js` first. Reuse an existing function before writing a new one.
- Add new shared functions to `utils/index.js` as named exports.
- Import from the folder, not from a deep path.
- A function used in only one component and unlikely to be reused can stay in that component.
- Typical candidates: date formatting (DD/MM/YYYY), Indian currency formatting (₹), validators, string helpers, safe getters.

```js
// src/utils/index.js
export const formatDate = (date) => {
  if (!date) return "";
  return new Date(date).toLocaleDateString("en-GB"); // DD/MM/YYYY
};

export const formatAmount = (amount) => {
  if (amount === null || amount === undefined) return "";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amount);
};
```

```jsx
// in any component
import { formatDate, formatAmount } from "../utils";
```

## 2. Routes live in `router/index.js`

All routes are defined in one place: `index.js` inside the `router` folder. Do not define routes inside components or `App.jsx`.

```
src/
└── router/
    └── index.js
```

**Rules**
- Use the `BrowserRouter`, `Routes`, and `Route` format from `react-router-dom`. Do not use `createBrowserRouter` or `RouterProvider`.
- Add every new page as a `<Route path="..." element={<Page />} />` inside the `<Routes>` block in `router/index.js`.
- Do not use `Suspense`. Import page components with normal `import` statements.
- `App.jsx` and `main.jsx` only render the router component. They do not hold route definitions.
- When navigating to another screen, pass only the ID through route params, never the full object.

```jsx
// src/router/index.js
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ProjectList from "../pages/ProjectList";
import ProjectDetails from "../pages/ProjectDetails";

const AppRouter = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/projects" element={<ProjectList />} />
        <Route path="/projects/:projectId" element={<ProjectDetails />} />
      </Routes>
    </BrowserRouter>
  );
};

export default AppRouter;
```

```jsx
// src/App.jsx
import AppRouter from "./router";

const App = () => <AppRouter />;

export default App;
```

## 3. Ant Design components are wrapped as generic components

Never use a raw antd component directly in a page. Create one generic wrapper component per antd component, in its own folder with an `index.js`. Pages then import the wrapper.

**Folder naming:** `ui` + component name, for example `uiTextField`, `uiSelect`, `uiDatePicker`, `uiButton`, `uiModal`, `uiTable`.

```
src/
└── components/
    ├── uiTextField/
    │   └── index.js
    ├── uiSelect/
    │   └── index.js
    └── uiButton/
        └── index.js
```

**Rules**
- Before using an antd component, check whether its `ui...` wrapper already exists. If not, create it first.
- Wrappers accept props so they work for every use case (label, value, onChange, placeholder, disabled, error message, and so on). Pass extra props through to antd with `...rest`.
- Pages and other components import only the wrapper, never `antd` directly for that component.
- Keep the wrapper generic. Do not put page-specific logic inside it.
- Buttons that trigger actions must support a `loading` prop (team standard).
- Dropdown wrappers need unique keys for options.

```jsx
// src/components/uiTextField/index.js
import React from "react";
import { Input } from "antd";

const UiTextField = ({
  label,
  value,
  onChange,
  placeholder,
  disabled = false,
  error,
  ...rest
}) => {
  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-sm font-medium">{label}</label>}
      <Input
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        status={error ? "error" : ""}
        {...rest}
      />
      {error && <span className="text-xs text-red-500">{error}</span>}
    </div>
  );
};

export default UiTextField;
```

```jsx
// in a page
import UiTextField from "../components/uiTextField";

<UiTextField
  label="Project Name"
  value={projectName}
  onChange={handleProjectNameChange}
/>;
```

## Checklist before finishing a task
- [ ] Any function used in more than one place is in `utils/index.js`
- [ ] Any new route is in `router/index.js`
- [ ] No page imports an antd component directly; it uses a `ui...` wrapper
- [ ] Any new wrapper is in its own `ui...` folder with an `index.js`