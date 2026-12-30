import { useCallback, useEffect } from "react";

export const TV_REFRESH_KEYS = [
    "F5",
    "ColorF0Red",
    "0",
    "Red",
    "BrowserRefresh",
    "Refresh",
];

export const TV_REFRESH_KEY_CODES = [116, 403, 48];

const EDITABLE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/**
 * Returns true when focus or event target is an editable form control
 * so remote/keyboard shortcuts never hijack typing.
 */
export function isEditableElement(element) {
    if (!element || typeof element !== "object") {
        return false;
    }

    const tagName = element.tagName ? element.tagName.toUpperCase() : "";
    if (EDITABLE_TAGS.has(tagName)) {
        return true;
    }

    if (element.isContentEditable) {
        return true;
    }

    const contentEditableAttr =
        typeof element.getAttribute === "function"
            ? element.getAttribute("contenteditable")
            : null;

    return contentEditableAttr === "" || contentEditableAttr === "true";
}

/**
 * Performs a full page reload with a cache-busting timestamp query parameter
 * so Smart TV browsers do not serve stale cached HTML or state.
 */
export function reloadWithCacheBust() {
    try {
        const url = new URL(window.location.href);
        url.searchParams.set("_t", Date.now().toString());
        window.location.replace(url.toString());
    } catch {
        window.location.reload();
    }
}

/**
 * Listens globally for Smart TV remote / keyboard refresh keys
 * (F5 / 116, ColorF0Red / 403, 0 / 48) and triggers either a soft refresh
 * callback or a cache-busted full page reload.
 */
export function useTvRefresh(onRefresh, { enabled = true } = {}) {
    const triggerRefresh = useCallback(() => {
        if (typeof onRefresh === "function") {
            onRefresh();
            return;
        }
        reloadWithCacheBust();
    }, [onRefresh]);

    useEffect(() => {
        if (!enabled) {
            return undefined;
        }

        const handleKeyDown = (e) => {
            if (e.defaultPrevented || e.repeat) {
                return;
            }

            if (e.ctrlKey || e.altKey || e.metaKey) {
                return;
            }

            if (
                isEditableElement(document.activeElement) ||
                isEditableElement(e.target)
            ) {
                return;
            }

            const keyCode = e.keyCode || e.which;
            const isRefreshKey =
                TV_REFRESH_KEYS.includes(e.key) ||
                TV_REFRESH_KEY_CODES.includes(keyCode);

            if (isRefreshKey) {
                e.preventDefault();
                triggerRefresh();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [enabled, triggerRefresh]);

    return { triggerRefresh };
}
