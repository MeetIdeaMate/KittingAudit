import { Image } from "antd";
import { CheckCircleFilled, CloseCircleFilled } from "@ant-design/icons";
import { CSLBASEURL, MASTERDATA_URL } from "../../../apiservices/endpoints";

const PANEL_VIEW = { SCAN: "SCAN", BOX: "BOX" };

const scanKey = (session) =>
    [session?.currentPartId, session?.latestScan?.partId, session?.latestScan?.scannedAt].join("|");

const boxKey = (session) => (session?.parentPartImageUrls || []).join("|");

const getCurrentPart = (session) =>
    session?.latestScan || session?.partDetails?.find((part) => part?.partId === session?.currentPartId);

// The panel shows whatever changed last: the scan of the selected part, or the full box images.
// An event carries both, so the previous session is needed to know which one is new.
const getPanelView = (session, prevSession) => {
    const hasBoxImages = Boolean(session?.parentPartImageUrls?.length);
    const hasScan = session?.latestScan !== undefined && Boolean(getCurrentPart(session));

    if (prevSession?.panelView && prevSession?.cslDetailInfoId === session?.cslDetailInfoId) {
        if (hasBoxImages && boxKey(session) !== boxKey(prevSession)) return PANEL_VIEW.BOX;
        if (hasScan && scanKey(session) !== scanKey(prevSession)) return PANEL_VIEW.SCAN;
        if (prevSession.panelView === PANEL_VIEW.BOX ? hasBoxImages : hasScan) return prevSession.panelView;
    }

    if (hasBoxImages && (!session?.latestScan || session?.pendingQty === 0)) return PANEL_VIEW.BOX;
    return hasScan ? PANEL_VIEW.SCAN : null;
};

export const withPanelView = (session, prevSession) => ({
    ...session,
    panelView: getPanelView(session, prevSession),
});

// Only `matched` decides the result: an empty `missingFeatures` does not mean the part matched.
const getScanResult = (scan) => {
    if (!scan) return "waiting";
    if (scan?.errorMessage) return "error";
    if (scan?.matched === true) return "matched";
    if (scan?.matched === false) return "not-matched";
    return "waiting";
};

const ScanResultPanel = ({ session }) => {
    const scan = session?.latestScan;
    const part = getCurrentPart(session);
    const result = getScanResult(scan);
    const isMatched = result === "matched";
    const isNotMatched = result === "not-matched";
    const missingFeatures = isNotMatched
        ? (scan?.missingFeatures || "").split(",").map((feature) => feature.trim()).filter(Boolean)
        : [];
    const hasResult = isMatched || isNotMatched;

    return (
        <div className="scan-panel">
            <div className="scan-panel-header">
                <div className="scan-panel-part">
                    <div className="scan-panel-part-number">{part?.partNumber}</div>
                    <div className="scan-panel-part-description">{part?.description}</div>
                </div>
                {hasResult && (
                    <span className={`scan-result scan-result--${result}`}>
                        {isMatched ? <CheckCircleFilled /> : <CloseCircleFilled />}
                        {isMatched ? "Part Matched" : "Part Not Matched"}
                    </span>
                )}
            </div>

            <div className="scan-section">
                <div className="scan-section-title">Expected Part</div>
                <div className="scan-section-body">
                    <div className="scan-section-image">
                        {part?.referenceImageUrl ? (
                            <Image src={`${MASTERDATA_URL}/get_image/${part?.referenceImageUrl}`} alt="Expected part" />
                        ) : (
                            <span className="scan-section-empty">No reference image</span>
                        )}
                    </div>
                    <div className="scan-section-missing" aria-hidden="true" />
                </div>
            </div>

            <div className={`scan-section scan-section--${result}`}>
                <div className="scan-section-title">
                    Detected Part
                    {hasResult && <span className="scan-section-tag">{isMatched ? "Match" : "No Match"}</span>}
                </div>
                <div className="scan-section-body">
                    <div className="scan-section-image">
                        {result === "error" ? (
                            <span className="scan-section-error">{scan?.errorMessage}</span>
                        ) : scan?.annotatedImageUrl ? (
                            <Image src={`${CSLBASEURL}/get_scanned_image/${scan?.annotatedImageUrl}`} alt="Detected part" />
                        ) : (
                            <span className="scan-section-empty">{scan ? "Image not available" : "Not scanned yet"}</span>
                        )}
                    </div>
                    <ul className="scan-section-missing">
                        {missingFeatures.map((feature, index) => (
                            <li key={`${feature}-${index}`}>{feature}</li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    );
};

const BoxImagesPanel = ({ images }) => (
    <div className="scan-panel">
        <div className="scan-panel-header">
            <div className="scan-panel-part-number">Final Packing Image</div>
        </div>
        <div className="box-images">
            {images?.map((image) => (
                <div className="box-image" key={image}>
                    <Image src={`${CSLBASEURL}/get_parentPart_image/${image}`} alt="Final packing" />
                </div>
            ))}
        </div>
    </div>
);

export const SessionPanel = ({ session }) => {
    if (session?.panelView === PANEL_VIEW.BOX) return <BoxImagesPanel images={session?.parentPartImageUrls} />;
    if (session?.panelView === PANEL_VIEW.SCAN) return <ScanResultPanel session={session} />;
    return null;
};
