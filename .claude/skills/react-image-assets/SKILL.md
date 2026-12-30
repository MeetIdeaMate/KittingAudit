---
name: react-image-assets
description: Rules for storing and using icons and images in the React (Vite) frontend. Use this skill whenever you add, import, or display an icon, logo, or image in a component or page, even if the user does not mention the assets folder.
---

# Icons and Images

All icons and images are stored in one folder and exported by name from a single `index.js`.

```
src/
└── assets/
    └── images/
        ├── index.js
        ├── logo.svg
        ├── dashboardIcon.svg
        └── projectIcon.svg
```

## Rules
- Save every new icon or image inside `src/assets/images/`.
- Do not keep images in `public/` or in other folders.
- In `index.js`, import each file, then export it as a **named export**. Do not use default exports.
- Name each export clearly in camelCase, for example `logo`, `dashboardIcon`, `projectIcon`.
- Components and pages import images from `assets/images` (the `index.js`). Never import an image by its file path.
- When adding a new image, add its import and export to `index.js` in the same change.
- Add `loading="lazy"` to every `<img>` tag (team standard), and always include an `alt` attribute.

## Example

```js
// src/assets/images/index.js
import logo from "./logo.svg";
import dashboardIcon from "./dashboardIcon.svg";
import projectIcon from "./projectIcon.svg";

export { logo, dashboardIcon, projectIcon };
```

```jsx
// in any component
import { logo, dashboardIcon } from "../assets/images";

<img src={logo} alt="Company logo" loading="lazy" />
<img src={dashboardIcon} alt="Dashboard" loading="lazy" />
```

## Checklist before finishing a task
- [ ] The image file is inside `src/assets/images/`
- [ ] It is imported and exported by name in `src/assets/images/index.js`
- [ ] The component imports it from `assets/images`, not by file path
- [ ] The `<img>` has `alt` and `loading="lazy"`