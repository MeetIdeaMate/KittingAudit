---
name: react-header-sidebar-layout
description: Structure and behaviour rules for the app Header (top bar) and SideBar (side menu) in the React frontend. Use this skill whenever you create or edit the header, top bar, sidebar, side menu, menu items, sub-menus (Master, Report), the page title shown in the header, logout, notification icon or badge, or the active-menu highlight, even if the user does not say "layout".
---

# Header and Sidebar Structure

The app shell has two parts: a **SideBar** (left) for navigation and a **Header** (top) for the page title and user actions. They share state through Redux (`headerReducer`) and `sessionStorage`.

```
src/
├── components/
│   ├── sideBar/
│   │   ├── index.js
│   │   └── style.scss
│   └── header/
│       ├── index.js
│       └── style.scss
├── reducers/
│   └── header.reducer.js
└── utils/
    └── appUtils/
        └── appAccessControl.js   (AccessPerforming)
```

Adjust folder names to match the project, but keep the same split.

---

## 1. SideBar

### Data sources
- **Menus come from the access-control helper, never hardcoded.** Call `AccessPerforming()` and use:
  - `filteredMenus`: top-level menus the user may see
  - `subMenuArray`: items shown under the **Master** collapse
  - `subMenuReportArray`: items shown under the **Report** collapse
  - `visibleMenus`: used as an effect dependency
- Every menu item has `name`, optional `isHide`, and optional `subMenu`. The `name` is also the route path (`/${name}`).
- Always drop hidden items: filter out `isHide` (and `isHide` sub-menus) before rendering.
- Menu icons come from the `sideMenuIcon` object in `assets/images`, keyed as `icn_${menu.name}`. Add a matching `icn_<Name>` entry whenever a new menu is added.
- Labels are the menu `name` with spaces inserted between camel-case words: `name.replace(/([a-z])([A-Z])/g, '$1 $2')`.

### Layout (top to bottom)
1. `<aside className="sidebar scrollbar">`
2. **Title block** (`<figure className="sidebar__title">`): app version, client logo, and the version-update notification component.
3. **Client-specific user block** (only for clients that need it, e.g. KB): department, user profile image, name, designation, and an **Approval** icon with a count badge, shown only for approver designations (HOD, Chief Operating Officer, Proprietor).
4. `<nav>` containing:
   - the main menu list (`<ul>` of `<li><Link>`)
   - a **Master** `Collapse` panel (only if at least one item in `subMenuArray` is visible)
   - a **Report** `Collapse` panel (only if at least one item in `subMenuReportArray` is visible)

### State and storage
| What | Where | Key |
|---|---|---|
| Active menu | `useState` + `sessionStorage` | `currentMenu` |
| Header title | `sessionStorage` + Redux | `headerTitle` |
| Role, designation, user id, name, department | `sessionStorage` (read only) | `role`, `designation`, `userId`, `name`, `department` |
| Approval count | `useState` + `sessionStorage` | `approveCount` |
| Collapse open/closed | `useState` | `collapsed`, `collapsedReport` |

- Use `sessionStorage` for all of the above. Do not mix in `localStorage` for the same keys.

### Behaviour rules
- **`handleMenus(menuItem)`** (wrap in `useCallback`) does four things when a menu is clicked: dispatch `headerReducer(menu.name)`, set `currentMenu` state, save `currentMenu` to `sessionStorage`, save `headerTitle` to `sessionStorage`.
- **Default route:** when the path is `/`, navigate to the first visible menu. If that menu has visible sub-menus, navigate to its first visible sub-menu. Call `handleMenus` for the item you navigated to.
- **Direct URL / refresh:** when the path is not `/`, take `location.pathname.substring(1)`, set it as `currentMenu`, and call `handleMenus` if it matches a menu.
- **Active highlight:** add the class `sidebar--active` when `currentMenu === menu.name`. Use the `classnames` library for conditional classes.
- **Approval icon click:** dispatch `headerReducer("Approval")`, set `currentMenu` to `"Approval"`, save both keys to `sessionStorage`, then `navigate("/Approval")`.
- **Approval count:** subscribe to the notification listener (`reftchNotification(userId, callback)`) in a `useEffect` keyed on `userId`, and update `approveCount` from the callback.
- Hide special menus by role where needed (for example `AccessController` is visible only when `role === "User"`).
- Menu and sub-menu lists use `key` on every `<li>`. Prefer a stable key (`menu.name`) over the array index.

### Skeleton

```jsx
const SideBar = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const location = useLocation();
  const { filteredMenus, subMenuArray, subMenuReportArray } = AccessPerforming();

  const [currentMenu, setCurrentMenu] = useState(sessionStorage.getItem("currentMenu"));
  const [collapsed, setCollapsed] = useState(false);
  const [collapsedReport, setCollapsedReport] = useState(false);

  const handleMenus = useCallback((menuItem) => {
    const menuName = menuItem?.name;
    dispatch(headerReducer(menuName));
    setCurrentMenu(menuName);
    sessionStorage.setItem("currentMenu", menuName);
    sessionStorage.setItem("headerTitle", menuName);
  }, [dispatch]);

  // default route + refresh handling (see Behaviour rules)
  useEffect(() => { /* ... */ }, [location.pathname, filteredMenus, handleMenus]);

  const visibleMenuList = filteredMenus
    ?.filter((menu) => !menu.isHide)
    ?.map((menu) => ({ ...menu, subMenu: menu.subMenu?.filter((s) => !s.isHide) }));

  return (
    <aside className="sidebar scrollbar">
      <figure className="sidebar__title">{/* version, logo, update notice */}</figure>
      <nav>
        <ul>
          {visibleMenuList?.map((menu) => (
            <li key={menu.name}>
              <Link
                className={classNames("sidebar__list", { "sidebar--active": currentMenu === menu.name })}
                onClick={() => handleMenus(menu)}
                to={`/${menu.name}`}
              >
                <figure>
                  <img src={sideMenuIcon[`icn_${menu.name}`]} alt={`${menu.name} icon`} loading="lazy" />
                  <span>{menu.name.replace(/([a-z])([A-Z])/g, "$1 $2")}</span>
                </figure>
              </Link>
            </li>
          ))}
        </ul>
        {/* Master and Report collapse panels */}
      </nav>
    </aside>
  );
};
```

### Master and Report panels
- Both panels are identical except for the list, the header text, and the open state. **Write one shared render function** (or small component) for a collapse panel and call it twice. Do not copy and paste the block.
- Panel header text turns orange (`#FF7A00`) when the panel is open.
- Each sub-menu `<Link>` gets the classes `sidebar__list SubMenu aslink`, plus `sidebar--active` when it is the current menu.

---

## 2. Header

### Layout
```
<div className="flexible">                      ← top bar
  <h1 className="header__title">{title}</h1>    ← page title
  <div className="flexible-end">                ← right-side actions
    [optional approval warning banner]
    [optional FY navigator]
    <logo />
    <logout icon with Tooltip />
    [optional notification icon with count badge]
  </div>
</div>
[notification drawer, rendered only when open]
```

### Rules
- **Title:** read it from Redux (`useSelector((state) => state.headerTitle.title)`). Never keep a separate title state in the header. Format it with the camel-case spacing regex.
- **Logout:** one `handleLogout` function that clears `sessionStorage` and `localStorage`, then `navigate("/", { replace: true })`. Show the icon inside an antd `Tooltip` titled "Log out".
- **Notification icon (client-specific):** show the bell icon with a count badge. The count is `JSON.parse(sessionStorage.getItem("countOfNotification")) || []` and the badge shows `count.length`. Clicking opens the notification drawer. Render the drawer only while `openNotificationDrawer` is true and pass `isOpen`, `allNotification`, and `handleclose`.
- **Approval warning banner (client-specific):** shown only when there are work orders pending edit approval and the client needs it. Show the first 3 numbers, with a **Show More / Show Less** toggle when there are more than 3. The data comes from a `useQuery` call (`GET_WO_EDIT`, endpoint `${WORKORDER}/pending-edit-approval`) with `refetchOnWindowFocus: false`. On a non-200 response, call `showNotification(response)`.
- **Client-specific parts** (`isKbClient()`, FY navigator, banner, notification) must stay behind client checks so other clients see a plain header.
- Icons (`logOut`, `Notification`) are imported from `assets/images`. Always add `alt` and `loading="lazy"`.
- Header background depends on department (`DESIGN AND DEVELOPMENT` uses `#fff`, everything else uses `var(--bg-color)`).

### Skeleton

```jsx
const Header = () => {
  const title = useSelector((state) => state.headerTitle.title);
  const navigate = useNavigate();

  const handleLogout = () => {
    sessionStorage.clear();
    localStorage.clear();
    navigate("/", { replace: true });
  };

  return (
    <>
      <div className="flexible">
        <h1 className="header__title">{title?.replace(/([a-z])([A-Z])/g, "$1 $2")}</h1>
        <div className="flexible-end">
          {/* optional banner, FY navigator */}
          <TechlambdasCorderLogo />
          <Tooltip title="Log out" placement="bottom">
            <img src={logOut} alt="Log out" loading="lazy" onClick={handleLogout} />
          </Tooltip>
          {/* optional notification icon with badge */}
        </div>
      </div>
      {/* notification drawer */}
    </>
  );
};
```

---

## 3. Styling
- Keep layout classes (`sidebar`, `sidebar__title`, `sidebar__list`, `sidebar--active`, `header__title`, `flexible`, `flexible-end`) in each component's `style.scss` (BEM-style names).
- For new code, prefer Tailwind utility classes over long inline `style={{...}}` objects. Do not copy the large inline style blocks from the existing components.
- Repeated styling such as the orange count badge should become one shared component or class.

## 4. Known issues to avoid
- Do not set `headerTitle` in `localStorage` in one place and `sessionStorage` in others. Use `sessionStorage` everywhere.
- Do not duplicate the Master and Report panel code.
- Do not use the array index as the `key` when a stable name exists.
- Do not read `sessionStorage` directly in many places. Wrap reads and `JSON.parse` calls in helpers in `utils/index.js`, with `try/catch`.

## Checklist before finishing a task
- [ ] Menus come from `AccessPerforming()`; hidden items are filtered out
- [ ] New menu has a matching `icn_<Name>` icon in `sideMenuIcon`
- [ ] Clicking a menu calls `handleMenus` (Redux title, `currentMenu`, `headerTitle`)
- [ ] `/` redirects to the first visible menu or sub-menu; refresh keeps the active menu
- [ ] Master and Report panels use one shared render function
- [ ] Header title comes from Redux, not local state
- [ ] Logout clears storage and navigates to `/` with `replace: true`
- [ ] Client-specific parts are behind client checks