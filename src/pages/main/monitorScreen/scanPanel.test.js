import React from "react";
import { render, screen } from "@testing-library/react";
import { SessionPanel, withPanelView } from "./scanPanel";

describe("scanPanel", () => {
    const baseSession = {
        userId: "user-1",
        cslDetailInfoId: "csl-1",
        currentPartId: "part-1",
        partDetails: [
            {
                partId: "part-1",
                partNumber: "PN-100",
                description: "Bracket",
            },
        ],
        parentPartImageUrls: [],
    };

    test("hides right-side scan panel when latestScan is null", () => {
        const session = withPanelView({ ...baseSession, latestScan: null });
        expect(session.panelView).toBeNull();

        const { container } = render(<SessionPanel session={session} />);
        expect(container).toBeEmptyDOMElement();
    });

    test("shows right-side scan panel when latestScan is present", () => {
        const session = withPanelView({
            ...baseSession,
            latestScan: {
                partId: "part-1",
                partNumber: "PN-100",
                description: "Bracket",
                matched: true,
                scannedAt: "2026-12-29T10:00:00Z",
            },
        });
        expect(session.panelView).toBe("SCAN");

        render(<SessionPanel session={session} />);
        expect(screen.getByText("PN-100")).toBeInTheDocument();
        expect(screen.getByText("Part Matched")).toBeInTheDocument();
    });
});
