import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { useTvRefresh } from "./useTvRefresh";

function TestHarness({ onRefresh }) {
    const { triggerRefresh } = useTvRefresh(onRefresh);

    return (
        <div>
            <input aria-label="Test input" />
            <textarea aria-label="Test textarea" />
            <button type="button" onClick={triggerRefresh}>
                Refresh
            </button>
        </div>
    );
}

describe("useTvRefresh", () => {
    const originalLocation = window.location;

    beforeEach(() => {
        delete window.location;
        window.location = {
            href: "https://example.com/tv?room=1",
            replace: jest.fn(),
            reload: jest.fn(),
        };
    });

    afterEach(() => {
        window.location = originalLocation;
        jest.restoreAllMocks();
    });

    test.each([
        ["F5", { key: "F5", keyCode: 116 }],
        ["ColorF0Red", { key: "ColorF0Red", keyCode: 403 }],
        ["0", { key: "0", keyCode: 48 }],
    ])("triggers onRefresh and prevents default for %s", (_label, eventInit) => {
        const onRefresh = jest.fn();
        render(<TestHarness onRefresh={onRefresh} />);

        const event = new KeyboardEvent("keydown", {
            ...eventInit,
            bubbles: true,
            cancelable: true,
        });
        window.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
        expect(onRefresh).toHaveBeenCalledTimes(1);
    });

    test("performs cache-busted location.replace when no onRefresh is provided", () => {
        render(<TestHarness />);

        fireEvent.keyDown(window, { key: "ColorF0Red", keyCode: 403 });

        expect(window.location.replace).toHaveBeenCalledTimes(1);
        const targetUrl = new URL(window.location.replace.mock.calls[0][0]);
        expect(targetUrl.pathname).toBe("/tv");
        expect(targetUrl.searchParams.get("room")).toBe("1");
        expect(targetUrl.searchParams.get("_t")).toMatch(/^\d+$/);
    });

    test("ignores unrelated keys", () => {
        const onRefresh = jest.fn();
        render(<TestHarness onRefresh={onRefresh} />);

        fireEvent.keyDown(window, { key: "Enter", keyCode: 13 });
        fireEvent.keyDown(window, { key: "ArrowRight", keyCode: 39 });

        expect(onRefresh).not.toHaveBeenCalled();
    });

    test("ignores refresh keys when focus is inside an input or textarea", () => {
        const onRefresh = jest.fn();
        render(<TestHarness onRefresh={onRefresh} />);

        const input = screen.getByLabelText("Test input");
        input.focus();
        fireEvent.keyDown(input, { key: "0", keyCode: 48 });

        const textarea = screen.getByLabelText("Test textarea");
        textarea.focus();
        fireEvent.keyDown(textarea, { key: "F5", keyCode: 116 });

        expect(onRefresh).not.toHaveBeenCalled();
    });

    test("ignores repeated or modifier-held keydown events", () => {
        const onRefresh = jest.fn();
        render(<TestHarness onRefresh={onRefresh} />);

        fireEvent.keyDown(window, { key: "0", keyCode: 48, repeat: true });
        fireEvent.keyDown(window, { key: "0", keyCode: 48, ctrlKey: true });

        expect(onRefresh).not.toHaveBeenCalled();
    });

    test("triggers refresh when fallback button is clicked", () => {
        const onRefresh = jest.fn();
        render(<TestHarness onRefresh={onRefresh} />);

        fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
        expect(onRefresh).toHaveBeenCalledTimes(1);
    });
});
