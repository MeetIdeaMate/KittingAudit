import {
    CheckCircleFilled,
    ExclamationCircleFilled,
} from "@ant-design/icons";
import { CSLBASEURL, MASTERDATA_URL } from "../../../apiservices/endpoints";
import { monitor_inprogress, monitor_pending } from "../../../assets/images";

export const TV_QR_PREFIX = "TVCONNECT:";
export const TV_POLL_INTERVAL_MS = 3000;
export const TV_NETWORK_RETRY_MS = 3000;
export const TV_SLOW_NETWORK_MS = 4000;
export const TV_EXPIRY_CHECK_INTERVAL_MS = 30000;
export const TV_DEFAULT_EXPIRES_SECONDS = 180;

export const TV_SCREENS = {
    CHECKING: "CHECKING",
    CODE: "CODE",
    MONITOR: "MONITOR",
};

export const TV_TOKEN_STATUS = {
    PENDING: "PENDING",
    CONNECTED: "CONNECTED",
    EXPIRED: "EXPIRED",
};

export const TV_COPY = {
    title: "Connect this TV",
    instructions: "On your phone, open the app and go to Connected TVs. Scan the QR or enter this code.",
    scanLabel: "Scan from the app",
    countdownPrefix: "New code in ",
    accessEnded: "Access for this TV has ended.",
    checkingStatus: "Connecting…",
    monitorTitle: "Monitor Screen",
    monitorSubtitle: "Live overview of part verification by user",
    activeUserLabel: "Active User",
    connectionLost: "Live connection lost — trying to reconnect…",
    offlineTitle: "No internet",
    offlineSubtitle: "Check your Wi-Fi or LAN cable. Trying to reconnect automatically…",
    offlineCode: "ERR_INTERNET_DISCONNECTED",
    slowTitle: "Slow network connection",
    slowSubtitle: "Taking longer than usual to reach the server. Please wait…",
    slowCode: "SLOW_NETWORK",
};

export const INITIAL_TV_REQUEST_INFO = {
    requestId: "",
    code: "",
    expiresInSeconds: 0,
};

export const INITIAL_TV_SESSION_INFO = {
    tvId: "",
    tvName: "",
    expiresAt: "",
};

export const INITIAL_TV_BOOLEANS = {
    isAccessEnded: false,
    isConnectionError: false,
    isOffline: typeof navigator !== "undefined" ? !navigator.onLine : false,
    isNetworkError: false,
    isSlowNetwork: false,
};

export const getTvPartColumns = () => [
    {
        title: "S.No",
        dataIndex: "sno",
        key: "sno",
        render: (text, record, index) => index + 1,
        width: 50,
    },
    {
        title: "Part No",
        dataIndex: "partNumber",
        key: "partNumber",
        width: 130,
    },
    {
        title: "Qty",
        dataIndex: "quantity",
        key: "quantity",
        align: "center",
        width: 60,
    },
    {
        title: "Part Img",
        dataIndex: "capturedImageUrls",
        key: "partImage",
        width: 60,
        render: (capturedImageUrls, record) => {
            const capturedImage = capturedImageUrls?.[0];
            const imageUrl = record?.referenceImageUrl
                ? `${MASTERDATA_URL}/get_image/${record?.referenceImageUrl}`
                : capturedImage && `${CSLBASEURL}/get_scanned_image/${capturedImage}`;
            return imageUrl ? (
                <img src={imageUrl} alt="Part" loading="lazy" className="part-thumb" />
            ) : (
                <span className="part-thumb part-thumb--empty">—</span>
            );
        },
    },
    {
        title: "Description",
        dataIndex: "description",
        key: "description",
    },
    {
        title: "Verified Part",
        dataIndex: "status",
        key: "status",
        align: "center",
        width: 110,
        render: (status, record) => {
            const isVerified = status === "VERIFIED";
            const isInProgress = status === "IN_PROGRESS";
            const isPending = status === "PENDING";
            return (
                <button
                    type="button"
                    className={`verify-toggle ${isVerified ? "is-verified" : "is-pending"}`}
                    disabled={isVerified}
                >
                    <span className="verify-toggle-qty">
                        {record?.verifiedQty ?? 0}/{record?.quantity}
                    </span>
                    {isVerified ? (
                        <CheckCircleFilled className="verify-icon verify-icon--ok" />
                    ) : isInProgress ? (
                        <img src={monitor_inprogress} alt="In progress" loading="lazy" />
                    ) : isPending ? (
                        <img src={monitor_pending} alt="Pending" loading="lazy" />
                    ) : (
                        <ExclamationCircleFilled className="verify-icon verify-icon--pending" />
                    )}
                </button>
            );
        },
    },
];
