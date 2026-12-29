import { useEffect, useMemo, useRef, useState } from "react";
import { UiTable, UiSelect } from "../../../components";
import * as api from "../../../actions";
import { CSLBASEURL, MASTERDATA_URL, PARTS_VERIFICATION_URL } from "../../../apiservices/endpoints";
import { useQuery } from "@tanstack/react-query";
import { showToast } from "../../../components/UiToastNotification";
import { SessionPanel, withPanelView } from "./scanPanel";
import { connectEventStream } from "../../../utils";
import { isEditableElement } from "../../../hooks/useTvRefresh";
import "./Styles.scss";
import {
    ArrowLeftOutlined,
    ArrowRightOutlined,
    PushpinFilled,
    PushpinOutlined,
    CheckCircleFilled,
    ExclamationCircleFilled,
} from "@ant-design/icons";
import { monitor_inprogress, monitor_pending, pendingPartsIcon, totalPartsIcon, user_icon, verifyPartsIcon } from "../../../assets/images";
import { Image } from "antd";

const PARTS_VERIFICATION_SSE_URL = `${PARTS_VERIFICATION_URL}/monitoring/live_stream`;
const PARTS_VERIFICATION_GET_ALL_URL = `${PARTS_VERIFICATION_URL}/monitoring/get_active_sessions_users_details`;
const getPartColumns = () => [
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
            const image = record?.referenceImageUrl
                ? `${MASTERDATA_URL}/get_image/${record?.referenceImageUrl}`
                : capturedImage && `${CSLBASEURL}/get_scanned_image/${capturedImage}`;
            return image ? (
                <Image src={image} alt="" className="part-thumb" />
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
            const isInprogress = status === "IN_PROGRESS";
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
                    ) : isInprogress ? (<img src={monitor_inprogress} alt="" />) :
                        isPending ? (<img src={monitor_pending} alt="" />) : (
                            <ExclamationCircleFilled className="verify-icon verify-icon--pending" />
                        )}
                </button>
            );
        },
    },
];

const toSessionMap = (list, prev) =>
    (list || []).reduce((map, session) => {
        if (session?.userId) map[session.userId] = withPanelView(session, prev?.[session.userId]);
        return map;
    }, {});

export const PartsVerification = () => {
    const scrollRef = useRef(null);
    const eventSourceRef = useRef(null);
    const connectionLostRef = useRef(false);
    // Users whose live events arrived while the full list was loading: those are newer than the list.
    const liveUserIdsRef = useRef(new Set());
    const [sessions, setSessions] = useState({});
    const [connectionError, setConnectionError] = useState(false);
    const [isOffline, setIsOffline] = useState(
        typeof navigator !== "undefined" ? !navigator.onLine : false
    );
    const [selectedUsers, setSelectedUsers] = useState(null);
    const [pinnedUserIds, setPinnedUserIds] = useState([]);

    const scrollBoard = (direction) => {
        const board = scrollRef.current;
        if (!board?.children?.length) return;
        // Cards have different widths (with or without the scan panel), so move to the next card's edge.
        const start = board.children[0].offsetLeft;
        const offsets = [...board.children].map((card) => card.offsetLeft - start);
        const left = direction > 0
            ? offsets.find((offset) => offset > board.scrollLeft + 4)
            : offsets.reverse().find((offset) => offset < board.scrollLeft - 4);
        if (left !== undefined) board.scrollTo({ left, behavior: "smooth" });
    };

    const scrollPartDetails = (direction) => {
        const board = scrollRef.current;
        if (!board?.children?.length) return;
        const start = board.children[0].offsetLeft;
        const cards = [...board.children];
        const activeCard =
            cards.find((card) => card.offsetLeft - start >= board.scrollLeft - 4) ||
            cards[0];
        const tableBody = activeCard?.querySelector(".parts-table .ant-table-body");
        if (!tableBody) return;
        const step = Math.max(120, Math.round(tableBody.clientHeight * 0.6));
        tableBody.scrollBy({ top: direction * step, behavior: "smooth" });
    };

    useEffect(() => {
        const handleOnline = () => setIsOffline(false);
        const handleOffline = () => {
            setIsOffline(true);
            setConnectionError(true);
        };

        window.addEventListener("online", handleOnline);
        window.addEventListener("offline", handleOffline);
        return () => {
            window.removeEventListener("online", handleOnline);
            window.removeEventListener("offline", handleOffline);
        };
    }, []);

    useEffect(() => {
        const handleRemoteKeyDown = (event) => {
            if (isEditableElement(document.activeElement) || isEditableElement(event.target)) {
                return;
            }
            if (event.key === "1") {
                scrollBoard(-1);
            } else if (event.key === "2") {
                scrollBoard(1);
            } else if (event.key === "3" || event.key === "ArrowUp" || event.key === "PageUp") {
                event.preventDefault();
                scrollPartDetails(-1);
            } else if (event.key === "4" || event.key === "ArrowDown" || event.key === "PageDown") {
                event.preventDefault();
                scrollPartDetails(1);
            }
        };

        window.addEventListener("keydown", handleRemoteKeyDown);
        return () => window.removeEventListener("keydown", handleRemoteKeyDown);
    }, []);

    const getAllSessions = () => {
        liveUserIdsRef.current = new Set();
        return api.get(PARTS_VERIFICATION_GET_ALL_URL);
    };

    const { refetch: refetchAllSessions } = useQuery(["FETCH_ALL_MONITOR_SESSIONS"], getAllSessions, {
        enabled: true,
        refetchOnWindowFocus: false,
        onSuccess: (res) => {
            if (res?.statusCode !== 200) return;
            const list = res?.result?.activeSessions || [];
            const liveUserIds = [...liveUserIdsRef.current];
            setSessions((prev) => {
                const next = toSessionMap(list, prev);
                liveUserIds.forEach((userId) => {
                    if (prev[userId]) next[userId] = prev[userId];
                    else delete next[userId];
                });
                return next;
            });
        },
        onError: () => {
            showToast.error("Error", "Could not load active sessions");
        },
    });

    useEffect(() => {
        const token = sessionStorage.getItem("_ac");

        const handleSessionUpdate = (event) => {
            try {
                const session = JSON.parse(event.data);
                if (!session?.userId) return;
                liveUserIdsRef.current.add(session.userId);
                setSessions((prev) => ({ ...prev, [session.userId]: withPanelView(session, prev[session.userId]) }));
                setConnectionError(false);
            } catch (err) {
                console.error("Failed to parse session-update event", err, event.data);
            }
        };

        const handleSessionEnded = (event) => {
            try {
                const payload = JSON.parse(event.data);
                if (!payload?.userId) return;
                liveUserIdsRef.current.add(payload.userId);
                setSessions((prev) => {
                    if (!(payload.userId in prev)) return prev;
                    const next = { ...prev };
                    delete next[payload.userId];
                    return next;
                });
            } catch (err) {
                console.error("Failed to parse session-ended event", err, event.data);
            }
        };

        const streamClient = connectEventStream({
            url: PARTS_VERIFICATION_SSE_URL,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            credentials: "include",
            autoReconnect: true,
            reconnectDelayMs: 3000,
            listeners: {
                "session-update": handleSessionUpdate,
                "session-ended": handleSessionEnded,
            },
            onOpen: () => {
                setConnectionError(false);
                // The stream sends nothing on connect, so reload the list to catch what was missed while offline.
                if (connectionLostRef.current) {
                    connectionLostRef.current = false;
                    refetchAllSessions();
                }
            },
            onError: (err) => {
                console.error("Parts verification SSE connection error", err);
                connectionLostRef.current = true;
                setConnectionError(true);
            },
        });
        eventSourceRef.current = streamClient;

        return () => {
            streamClient.close();
            eventSourceRef.current = null;
        };
    }, [refetchAllSessions]);

    const liveUsers = useMemo(() => Object.values(sessions), [sessions]);
    const allUsers = liveUsers.length ? liveUsers : [];
    const userFilterOptions = useMemo(
        () => allUsers?.map((userDetails) => ({ label: userDetails?.userName, value: userDetails?.userId, key: userDetails?.userId })),
        [allUsers]
    );

    const visibleUsers =
        selectedUsers
            ? allUsers?.filter((userDetails) => selectedUsers === userDetails?.userId)
            : allUsers;

    const handlePinToggle = (userId) => {
        setPinnedUserIds((prev) =>
            prev.includes(userId) ? prev?.filter((id) => id !== userId) : [...prev, userId]
        );
    };

    const orderedUsers = pinnedUserIds?.length
        ? [...visibleUsers].sort(
            (a, b) => Number(pinnedUserIds?.includes(b?.userId)) - Number(pinnedUserIds?.includes(a?.userId))
        )
        : visibleUsers;

    return (
    <div className="monitor-screen">
        <div className="monitor-fixed-top">
            <div className="monitor-header">
                <div className="monitor-header-titles">
                    <h2>Monitor Screen</h2>
                    <p>Live overview of part verification by user</p>
                </div>
                <div className="monitor-header-filters">
                    <UiSelect
                        isStyle={true}
                        placeholder={'All User'}
                        options={userFilterOptions}
                        value={selectedUsers}
                        onChange={(userdetails) => setSelectedUsers(userdetails)}
                        style={{ minWidth: 180 }}
                    />
                </div>
            </div>

            {(isOffline || connectionError) && (
                <div className="monitor-connection-warning">
                    {isOffline
                        ? "Network disconnected — please check your internet connection…"
                        : "Live connection lost — trying to reconnect…"}
                </div>
            )}

            <div className="monitor-active-user-row">
                <span className="monitor-active-user-label">Active User</span>
                <span className="active-user-count">{allUsers?.length || 0}</span>
            </div>
        </div>

        <div className="parts-verification-board-wrap">
            <button className="board-nav-arrow board-nav-arrow--prev" onClick={() => scrollBoard(-1)}>
                <ArrowLeftOutlined />
            </button>
            <div className="parts-verification-board" ref={scrollRef}>
                {orderedUsers?.map((session) => {
                    const isPinned = pinnedUserIds?.includes(session?.userId);
                    return (
                        <div className={`user-group ${session?.panelView ? "has-scan-panel" : ""}`} key={session?.userId}>
                            <div className={`user-panel ${isPinned ? "is-pinned" : ""}`}>
                                <div className="user-panel-header">
                                    <img src={user_icon} alt="" className="user-avatar" />
                                    <span className="user-name">{session?.userName}</span>
                                    <div className="user-panel-actions">
                                        {isPinned && (
                                            <span className="pinned-badge">
                                                <PushpinFilled /> Pinned this User
                                            </span>
                                        )}
                                        <button
                                            type="button"
                                            className={`pin-toggle ${isPinned ? "is-active" : ""}`}
                                            onClick={() => handlePinToggle(session?.userId)}
                                            title={isPinned ? "Unpin user" : "Pin user"}
                                        >
                                            {isPinned ? <PushpinFilled /> : <PushpinOutlined />}
                                        </button>
                                    </div>
                                </div>

                                <div className="device-row">
                                    <div className="device-info">
                                        <div className="device-id">{session?.crNumber}</div>
                                        <div className="device-model">{session?.fimNumber}</div>
                                    </div>
                                    <div className="stat-pills">
                                        <div className="stat-pill stat-pill--total">
                                            <span className="stat-pill-label">Total Part Qty</span>
                                            <span className="stat-pill-value">
                                                {session?.totalQty ?? 0}
                                                <img className="stat-pill-icon" src={totalPartsIcon} alt="" />
                                            </span>
                                        </div>
                                        <div className="stat-pill stat-pill--verified">
                                            <span className="stat-pill-label">Verified Qty</span>
                                            <span className="stat-pill-value">
                                                {session?.verifiedQty ?? 0}
                                                <img className="stat-pill-icon" src={verifyPartsIcon} alt="" />
                                            </span>
                                        </div>
                                        <div className="stat-pill stat-pill--pending">
                                            <span className="stat-pill-label">Pending Qty</span>
                                            <span className="stat-pill-value">
                                                {session?.pendingQty ?? 0}
                                                <img className="stat-pill-icon" src={pendingPartsIcon} alt="" />
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="user-panel-body">
                                    <UiTable
                                        className="parts-table"
                                        columns={getPartColumns()}
                                        dataSource={session?.partDetails || []}
                                        rowKey="partId"
                                        pagination={false}
                                        scroll={{ y: 1 }} 
                                        rowClassName={(record) => (record?.status === "NOT_MATCHED" ? "row-pending" : "")}
                                    />
                                </div>
                            </div>
                            <SessionPanel session={session} />
                        </div>
                    );
                })}
            </div>
            <button className="board-nav-arrow board-nav-arrow--next" onClick={() => scrollBoard(1)}>
                <ArrowRightOutlined />
            </button>
        </div>
    </div>
);
};

export default PartsVerification;