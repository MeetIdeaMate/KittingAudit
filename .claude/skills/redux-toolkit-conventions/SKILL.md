---
name: redux-toolkit-conventions
description: Conventions for adding or modifying Redux state in this project (Redux Toolkit slices in a `reducers/` folder, combined in a root reducer, store in a `store/` folder). Use this skill whenever the user wants to add a new slice or reducer, add or change global state, dispatch actions, read state with useSelector, wire a reducer into the root reducer, or touch anything related to login, loader, header title, or config state, even if they only say "add a new state", "store this globally", or "create a reducer".
---

# Redux Toolkit Conventions

This project uses **Redux Toolkit** (`createSlice`, `configureStore`) with a single root reducer built via `combineReducers`. Follow the structure and naming below exactly so new code matches the existing code.

## Project layout

```
reducers/
├── index.js            # rootReducer = combineReducers({...})
├── login.reducer.js    # loginAction slice
├── loader.reducer.js   # isLoading slice
├── header.reducer.js   # headerTitle slice
└── config.reducer.js   # configAction slice
store/
└── index.js            # configureStore({ reducer: rootReducer })
```

Imports use absolute paths (e.g. `import rootReducer from "reducers"`, `import { departmentIdKey } from "utils/appUtils"`).

## Slice file pattern

File name: `<feature>.reducer.js`. Each file:

1. Imports `createSlice` from `@reduxjs/toolkit`.
2. Exports a **named slice constant** (e.g. `headerTitle`, `isLoading`, `loginAction`).
3. Exports the **action creator(s)** as a named export, destructured from `<slice>.actions`.
4. Default-exports `<slice>.reducer`.

```javascript
import { createSlice } from "@reduxjs/toolkit";

export const headerTitle = createSlice({
  name: "header",
  initialState: {
    title: "Production",
  },
  reducers: {
    headerReducer: (state, action) => {
      state.title = action.payload;
    },
  },
});

export const { headerReducer } = headerTitle.actions;

export default headerTitle.reducer;
```

### Naming rules

| Thing | Convention | Examples |
|---|---|---|
| File | `<feature>.reducer.js` | `header.reducer.js` |
| Slice `name` | short lowercase string | `"header"`, `"loader"`, `"login"` |
| Slice constant | camelCase noun/action | `headerTitle`, `isLoading`, `loginAction` |
| Reducer function (action creator) | `<feature>Reducer` | `headerReducer`, `loaderReducer`, `loginReducer` |
| Key in `rootReducer` | same as the slice constant | `headerTitle`, `isLoading`, `loginAction`, `configAction` |

Note: the reducer functions inside `reducers: {}` are also what gets exported as action creators, which is why they are called `xxxReducer`. Keep this convention.

### Mutating state

Redux Toolkit uses Immer, so write **direct mutations** on `state` (`state.title = action.payload`). Do not spread or return new objects unless replacing the whole state.

## Registering a new slice

1. Create `reducers/<feature>.reducer.js` following the pattern above.
2. In `reducers/index.js`, import the **default export** and add it to `combineReducers`. The import name becomes the state key:

```javascript
import { combineReducers } from "redux";
import loginAction from "./login.reducer";
import isLoading from "./loader.reducer";
import headerTitle from "./header.reducer";
import configAction from "./config.reducer";
import newFeature from "./newFeature.reducer"; // new

const rootReducer = combineReducers({
  loginAction,
  isLoading,
  headerTitle,
  configAction,
  newFeature, // new
});

export default rootReducer;
```

3. Do **not** modify `store/index.js`; it already consumes `rootReducer`:

```javascript
import { configureStore } from "@reduxjs/toolkit";
import rootReducer from "reducers";

export const store = configureStore({
  reducer: rootReducer,
});
```

## Reading and writing state in components

State shape is `state.<rootKey>.<field>`, so note the root key is the slice constant name, not the slice's `name` string.

```javascript
import { useDispatch, useSelector } from "react-redux";
import { headerReducer } from "reducers/header.reducer";
import { loaderReducer } from "reducers/loader.reducer";

const title = useSelector((state) => state.headerTitle.title);
const loading = useSelector((state) => state.isLoading.loading);
const loginData = useSelector((state) => state.loginAction.data);

const dispatch = useDispatch();
dispatch(headerReducer("Dashboard"));
dispatch(loaderReducer(true));
```

## Existing slices (reference)

| Root key | File | State shape | Action creator | Payload |
|---|---|---|---|---|
| `headerTitle` | `header.reducer.js` | `{ title: "Production" }` | `headerReducer` | string |
| `isLoading` | `loader.reducer.js` | `{ loading: false }` | `loaderReducer` | boolean |
| `loginAction` | `login.reducer.js` | `{ data: null }` | `loginReducer` | login response object |
| `configAction` | `config.reducer.js` | see file | see file | see file |

## The login slice has side effects (important)

`loginReducer` writes to `sessionStorage` / `localStorage` **inside the reducer**, then sets `state.data`. Keys written:

- `sessionStorage`: `currentMenu` ("production"), `name`, `userId`, `department`, `designation`, `companyName`, `role`, `_ac` (token), and the key held in `departmentIdKey` (from `utils/appUtils`) for `departmentId`
- `localStorage`: `headerTitle` ("Production")

Guidance:

- When changing login behavior, keep these keys in sync with where they are read elsewhere in the app. Search for the key before renaming it.
- Use optional chaining on the payload (`action?.payload?.name`) as the existing code does.
- Reducers should normally be pure. Do not copy this storage pattern into new slices. For new features, prefer keeping the reducer pure and doing storage writes in the component, a thunk, or a listener middleware, unless the user explicitly asks to match the login pattern. If asked to modify login, mention this trade-off briefly but follow the existing approach.

## Checklist before finishing

- [ ] File is `reducers/<feature>.reducer.js`
- [ ] Slice, action creator(s) and default reducer are all exported
- [ ] Action creators named `<feature>Reducer`
- [ ] Slice registered in `reducers/index.js` (import default, add to `combineReducers`)
- [ ] `store/index.js` untouched
- [ ] Components select via `state.<rootKey>.<field>`
- [ ] No unnecessary side effects added inside new reducers