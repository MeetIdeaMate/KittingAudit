---
name: api-integration
description: How to integrate APIs in a React component with React Query (useQuery), show the backend message with showNotification in onSuccess, and drive the global loader and button loading from the isFetching booleans. Covers the state created for API calls (data, filters, UI booleans, form info), the API function style, query keys, manual calls with queryClient.prefetchQuery, pagination and the component layout order. Use this skill whenever the user asks to connect, integrate, call or fetch an API in a component, add a list/create/update/approve/get-by-id call, add a loader or notification to an API call, or build a new screen in the same style as the CustomerMaterials component, even if they do not mention useQuery.
---

# API Integration (useQuery + Notification + Loader)

Every screen follows one pattern. Copy it exactly so all components look and behave the same.

1. API functions are small arrow functions that call `api.get / post / patch`.
2. Every call is a `useQuery`. Calls that must run on a user action use `enabled: false` and are triggered with `queryClient.prefetchQuery`.
3. Every `onSuccess` shows the backend message with `showNotification(response)`, then runs the follow-up (close drawer, reset form, refetch list).
4. The `isFetching` boolean of each call feeds the global loader (`loaderReducer`) and the loading state of the action button.
5. Data, filters, form info and UI flags live in state objects, not in many separate `useState` calls.

Also follow `AGENTS.md`: optional chaining on every value read, no single-letter names, loading state on every action button, no duplicate API calls, pass only IDs between screens.

## Imports

```jsx
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDispatch } from "react-redux";
import dayjs from "dayjs";
import { UiButton, UiTable } from "components";
import { showNotification, tempMessage } from "components/Notification";
import * as api from "actions";
import { ORDER } from "apiservices/endpoints";        // endpoint constants live in apiservices/endpoints
import { loaderReducer } from "reducers/loader.reducer";
import { tablePageSizeOptions } from "utils/appUtils";
import { initialOrderInfo } from "./config";            // initial form object lives in the screen's config.js
```

Never hardcode a URL in the component. Add it to `apiservices/endpoints` and import it.

## Component layout order

Write the component in this order. Do not mix the stages.

| Stage | What goes here |
|---|---|
| 1. Hooks and session values | `useQueryClient`, `useDispatch`, access control, `sessionStorage` values such as the user ID |
| 2. State | data, filters, UI booleans, form info, selected record, option lists |
| 3. API functions | one arrow function per endpoint |
| 4. useQuery calls | auto calls first (dropdown data, list), then manual calls (create, update, approve, get by ID) |
| 5. Handlers | open/close, view, edit, field change, pagination, filters, submit |
| 6. useEffect | enable/disable the submit button, dispatch the loader |
| 7. JSX | table, drawer or modal, buttons wired to the handlers |

## Stage 2: State created for API calls

Keep related data in one object. Use a name that says what it holds.

```jsx
const [orderData, setOrderData] = useState({});                // response of the list API (page result)
const [orderFilters, setOrderFilters] = useState({              // everything that changes the list query
  page: 0, size: 25, fromDate: "", toDate: "", searchValue: "", searchFilter: ""
});
const [orderInfo, setOrderInfo] = useState(initialOrderInfo);   // form object (create / edit / view)
const [orderBooleans, setOrderBooleans] = useState({            // UI flags in one object
  isAddNew: false, isSubmitEnabled: false, isApproved: false
});
const [selectedOrderDetails, setSelectedOrderDetails] = useState({}); // row picked for a confirm modal
const [customerList, setCustomerList] = useState([]);           // dropdown options: [{ key, value }]
const [selectedAction, setSelectedAction] = useState("");       // "add" | "edit" | "view"
```

Rules:
- Page is **0-based** in state and in the API (`page: 0`). The table is 1-based, so convert in the handler: `page: page - 1`.
- Reset `page` to `0` and `size` to `25` whenever a filter or search value changes.
- Dropdown options use `{ key: id, value: label }` so the select handler can read both.
- Put the initial form object (`initialOrderInfo`) in `config.js` so Add can reset the form with it.

## Stage 3: API functions

One line per endpoint. Build optional query parameters with a conditional string.

```jsx
const getAllCustomer = () => api.get(`${CUSTOMER}`);
const addOrder = (payload) => api.post(`${ORDER}`, payload);
const approveOrder = (id, payload) => api.patch(`${ORDER}/approved/${id}`, payload);
const getOrderById = (id) => api.get(`${ORDER}/get_order/${id}`);
const getAllOrders = (page, size, fromDate, toDate, searchValue) =>
  api.get(
    `${ORDER}/page?page=${page}&size=${size}` +
    `${fromDate && toDate ? `&fromDate=${fromDate}&toDate=${toDate}` : ""}` +
    `${searchValue ? `&customerNameSearch=${searchValue}` : ""}`
  );
```

## Stage 4: useQuery patterns

### Query key naming

`UPPER_SNAKE_CASE`, starting with the action: `FETCH_ALL_ORDERS`, `FETCH_ORDER_BY_ID`, `ADD_ORDER`, `APPROVE_ORDER`.
- Auto calls put the values that should trigger a refetch in the key: `["FETCH_ALL_ORDERS", orderFilters?.page, orderFilters?.size, ...]`.
- Manual calls use `[KEY, ""]`.

Always set `refetchOnWindowFocus: false`.

### A. Auto call on mount (dropdown data)

```jsx
useQuery(["FETCH_CUSTOMER", ""], getAllCustomer, {
  onSuccess: (customerResponse) => {
    const options = (customerResponse ?? []).map((details) => ({
      key: details?.customerId,
      value: details?.customerName,
    }));
    setCustomerList(options);
  },
  enabled: true,
  refetchOnWindowFocus: false,
});
```

### B. Paginated list (refetches when the key changes)

```jsx
const { isFetching: isFetchingOrders, refetch: fetchAllOrders } = useQuery(
  ["FETCH_ALL_ORDERS", orderFilters?.page, orderFilters?.size, orderFilters?.fromDate, orderFilters?.toDate, orderFilters?.searchValue],
  () => getAllOrders(orderFilters?.page, orderFilters?.size, orderFilters?.fromDate, orderFilters?.toDate, orderFilters?.searchValue),
  {
    onSuccess: (orderResponse) => {
      if (orderResponse?.statusCode === 200) {
        setOrderData(orderResponse?.result?.orderPage);
      } else {
        showNotification(orderResponse);
      }
    },
    enabled: true,
    refetchOnWindowFocus: false,
  }
);
```

Keep the `refetch` function (renamed to `fetchAllOrders`). Create, update and approve call it after success.

### C. Manual call: create / update / approve

`enabled: false` so it never runs by itself. Show the message, then follow up only on the success status.

```jsx
const { isFetching: isAddingOrder } = useQuery(["ADD_ORDER", ""], addOrder, {
  onSuccess: (addResponse) => {
    showNotification(addResponse);                       // always show the backend message
    if (addResponse?.status === 201) {                   // 201 create, 200 update / approve
      setOrderBooleans((previousBooleans) => ({ ...previousBooleans, isAddNew: false }));
      setOrderInfo(initialOrderInfo);
      fetchAllOrders();
    }
  },
  enabled: false,
  refetchOnWindowFocus: false,
});
```

Trigger it from the handler with `queryClient.prefetchQuery` and the **same key**:

```jsx
const handleSubmit = () => {
  const payload = {
    receivedDate: dayjs(orderInfo?.receivedDate).format("YYYY-MM-DDTHH:mm:ss"),
    ...(orderInfo?.shipmentNo ? { shipmentNo: orderInfo?.shipmentNo } : {}),   // optional field
    customerId: orderInfo?.customerId,
    details: (orderInfo?.details ?? []).map((detail) => ({
      productId: detail?.productId,
      count: Number(detail?.count),                                             // numbers as numbers
    })),
  };
  queryClient.prefetchQuery(["ADD_ORDER", ""], () => addOrder(payload));
};
```

For calls with an ID and a payload (approve):

```jsx
queryClient.prefetchQuery(["APPROVE_ORDER", ""], () =>
  approveOrder(selectedOrderDetails?.orderId, payload)
);
```

### D. Get by ID (view / edit)

Check the ID exists before calling. Pass only the ID, never the whole row object.

```jsx
const { isFetching: isFetchingOrder } = useQuery(["FETCH_ORDER_BY_ID", ""], getOrderById, {
  onSuccess: (orderByIdResponse) => {
    if (orderByIdResponse?.statusCode === 200) {
      setOrderBooleans((previousBooleans) => ({ ...previousBooleans, isAddNew: true }));
      setOrderInfo(orderByIdResponse?.result?.order);
    } else {
      showNotification(orderByIdResponse);
    }
  },
  enabled: false,
  refetchOnWindowFocus: false,
});

const handleView = (orderId) => {
  if (!orderId) return;
  setSelectedAction("view");
  queryClient.prefetchQuery(["FETCH_ORDER_BY_ID", ""], () => getOrderById(orderId));
};
```

### E. Direct call inside a handler (dependent dropdowns)

When a call needs a runtime argument and is not a screen-level call, `await` the API function directly and catch errors with a notification.

```jsx
try {
  const productResponse = await getProductByCategory(categoryId);
  // map to options and update the row
} catch (error) {
  showNotification({ statusCode: 500, message: `${error}` });
}
```

## Notification rules

- Import `showNotification` and `tempMessage` from `components/Notification`.
- In `onSuccess`, pass the whole response: `showNotification(response)`. It reads the status and message from the backend.
- Success and failure both go through `showNotification`. Only the follow-up actions are conditional.
- Status field differs by endpoint: write calls (POST / PATCH) return `status` (201 / 200). Page and get-by-ID calls return `statusCode` (200). Check what the endpoint returns before writing the condition.
- Client-side messages (validation, duplicates): `showNotification({ ...tempMessage, message: "This product is already selected." })`.
- Caught errors: `showNotification({ statusCode: 500, message: `${error}` })`.

## Stage 6: Loader and button state

Take `isFetching` from every call, rename it to a clear boolean, and feed it to the loader. List each boolean as its **own** dependency.

```jsx
useEffect(() => {
  const isLoading = isFetchingOrders || isAddingOrder || isFetchingOrder || isApprovingOrder;
  dispatch(loaderReducer(isLoading));
}, [dispatch, isFetchingOrders, isAddingOrder, isFetchingOrder, isApprovingOrder]);
```

Use the same boolean for the button that triggered the call:

```jsx
<UiButton type="primary" onClick={handleApproveOrder} isLoading={isApprovingOrder}>Yes</UiButton>
```

Enable or disable the submit button with a derived flag:

```jsx
useEffect(() => {
  const isAllRowsFilled =
    (orderInfo?.details ?? []).length > 0 &&
    orderInfo.details.every((detail) => detail?.productId && detail?.count);
  const isEnabled = Boolean(orderInfo?.customerName && orderInfo?.receivedDate && isAllRowsFilled);
  setOrderBooleans((previousBooleans) => ({ ...previousBooleans, isSubmitEnabled: isEnabled }));
}, [orderInfo]);
```

## Stage 5: Handlers for lists

```jsx
const handlePagination = (page, size) => {
  setOrderFilters((previousFilters) => ({ ...previousFilters, page: page - 1, size }));
};

const handleDateChange = (dateRange) => {
  if (dateRange) {
    const fromDate = dayjs(dateRange?.[0]).format("YYYY-MM-DD");
    const toDate = dayjs(dateRange?.[1]).format("YYYY-MM-DD");
    setOrderFilters((previousFilters) => ({ ...previousFilters, fromDate, toDate, page: 0, size: 25 }));
  } else {
    setOrderFilters((previousFilters) => ({ ...previousFilters, fromDate: "", toDate: "", page: 0, size: 25 }));
  }
};
```

Table wiring (server-side pagination):

```jsx
<UiTable
  columns={ORDER_TABLE_HEADER(handleView, handleApprove)}   // columns come from config.js
  dataSource={orderData?.content || []}
  pagination={{
    pageSize: orderFilters?.size,
    current: orderFilters?.page + 1,
    total: orderData?.totalElements,
    pageSizeOptions: tablePageSizeOptions,
    showSizeChanger: true,
    onChange: (page, size) => handlePagination(page, size),
  }}
/>
```

## Mistakes to avoid (found in the reference component)

| Problem | Fix |
|---|---|
| Loader deps written as `[dispatch, a, b \|\| c]` | List every boolean separately: `[dispatch, a, b, c]` |
| Approve call missing from the loader condition | Include every `isFetching` boolean in the loader |
| `useQuery(key, getProductByCategory, { enabled: false })` with no ID | Call it directly with `await getProductByCategory(id)` inside the handler |
| `(value, _, name, text)` and `(e) =>` | Use full names: `event`, `index`, `selectedName` |
| `prev` | Name it after what it holds: `previousFilters`, `previousBooleans` |
| `.map(...)` returning JSX without a `key` | Add `key={detail?.label}` |
| Flag named `isButtonDisable` that is `true` when the button is enabled | Name it `isSubmitEnabled` |
| `enabled: Boolean(page \|\| size \|\| ...)` when `size` is always set | Use `enabled: true` if the list always loads |
| Reading `list.id` or `props.value.name` directly | `list?.id`, `props?.value?.name` |

## Checklist before finishing

- [ ] Endpoints come from `apiservices/endpoints`, API functions are one-liners
- [ ] Query keys are `UPPER_SNAKE_CASE`; manual calls use `enabled: false` and `refetchOnWindowFocus: false`
- [ ] `showNotification(response)` runs in `onSuccess`, and the follow-up only on the success status
- [ ] List refetches after create, update and approve
- [ ] Every `isFetching` boolean is in the loader effect, each as its own dependency
- [ ] Action buttons use the matching boolean for `isLoading` and are disabled while loading
- [ ] Get-by-ID checks the ID first and only the ID is passed around
- [ ] State grouped into objects (data, filters, booleans, form info); filters reset `page` to 0
- [ ] Optional chaining and fallbacks on every value read; no single-letter names
- [ ] Table columns and the initial form object live in `config.js`