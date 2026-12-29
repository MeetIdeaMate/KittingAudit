import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import dayjs from "dayjs";
import { ArrowLeftOutlined, ArrowRightOutlined, ReloadOutlined } from "@ant-design/icons";
import { UiQRCode, UiTable } from "../../components";
import {
    MONITOR_ACTIVE_SESSIONS_URL,
    MONITOR_LIVE_STREAM_URL,
    TV_ACCESS_REQUEST,
    TV_ACCESS_TOKEN,
} from "../../apiservices/endpoints";
import {
    pendingPartsIcon,
    tl_pdf_logo,
    totalPartsIcon,
    user_icon,
    verifyPartsIcon,
} from "../../assets/images";
import packageJson from "../../../package.json";
import { SessionPanel, withPanelView } from "../main/monitorScreen/scanPanel";
import { connectEventStream } from "../../utils";
import { isEditableElement, useTvRefresh } from "../../hooks/useTvRefresh";
import {
    INITIAL_TV_BOOLEANS,
    INITIAL_TV_REQUEST_INFO,
    INITIAL_TV_SESSION_INFO,
    TV_COPY,
    TV_DEFAULT_EXPIRES_SECONDS,
    TV_EXPIRY_CHECK_INTERVAL_MS,
    TV_NETWORK_RETRY_MS,
    TV_POLL_INTERVAL_MS,
    TV_QR_PREFIX,
    TV_SCREENS,
    TV_SLOW_NETWORK_MS,
    TV_TOKEN_STATUS,
    getTvPartColumns,
} from "./config";
import "../main/monitorScreen/Styles.scss";
import "./style.scss";

const tvApiClient = axios.create({ withCredentials: true });
const requestTvCode = () => tvApiClient.post(TV_ACCESS_REQUEST);
const checkTvToken = (requestId) =>
    tvApiClient.post(TV_ACCESS_TOKEN, { requestId });

const getResponseStatus = (responseOrError) =>
    responseOrError?.response?.status ??
    responseOrError?.status ??
    responseOrError?.data?.statusCode ??
    null;

const isUnauthorizedStatus = (status) => status === 401 || status === 403;

const formatCountdown = (totalSeconds) => {
    const safeSeconds = Math.max(0, Math.floor(totalSeconds || 0));
    const minutes = Math.floor(safeSeconds / 60);
    const seconds = safeSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
};

const toSessionMap = (sessionList, previousSessions) =>
    (sessionList || []).reduce((sessionMap, session) => {
        if (session?.userId) {
            sessionMap[session.userId] = withPanelView(
                session,
                previousSessions?.[session.userId]
            );
        }
        return sessionMap;
    }, {});

const TvDinoIcon = () => (
    <svg
        className="tv-dino-svg"
        viewBox="0 0 88 94"
        width="64"
        height="68"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
    >
        <path
            d="M44 4h32v4h4v16h-4v4h-12v4h10v4h-14v8h6v10h-4v-6h-2v12h-4v6h-4v4h-4v14h6v4H40V76h-4v-6h-4v10h6v4H26V66h-4v-4h-4v-4h-4v-6h-4V36h4v8h4v4h4v2h6v-4h4v-4h4v-4h4v-4h4V14h4V8h4V4zm8 6v4h4v-4h-4z"
            fill="currentColor"
        />
    </svg>
);

const TvLogin = () => {
    // 1. Variable declarations
    const queryClient = useQueryClient();
    const scrollRef = useRef(null);
    const streamClientRef = useRef(null);
    const liveUserIdsRef = useRef(new Set());
    const isMountedRef = useRef(true);
    const isRequestingCodeRef = useRef(false);
    const isCheckingSessionRef = useRef(false);
    const retryTimerRef = useRef(null);
    const streamReconnectTimerRef = useRef(null);
    const slowNetworkTimerRef = useRef(null);
    const partColumns = useMemo(() => getTvPartColumns(), []);

    const getTvActiveSessions = useCallback(() => {
        liveUserIdsRef.current = new Set();
        return tvApiClient.get(MONITOR_ACTIVE_SESSIONS_URL);
    }, []);

    // 2. State initialization
    const [currentScreen, setCurrentScreen] = useState(TV_SCREENS.CHECKING);
    const [tvRequestInfo, setTvRequestInfo] = useState(INITIAL_TV_REQUEST_INFO);
    const [countdownSeconds, setCountdownSeconds] = useState(0);
    const [tvSessionInfo, setTvSessionInfo] = useState(INITIAL_TV_SESSION_INFO);
    const [sessions, setSessions] = useState({});
    const [tvBooleans, setTvBooleans] = useState(INITIAL_TV_BOOLEANS);
    const { triggerRefresh } = useTvRefresh(undefined, {
        enabled: currentScreen === TV_SCREENS.MONITOR,
    });

    // 3. API queries using useQuery (manual triggers via prefetchQuery)
    useQuery(["CHECK_TV_ACTIVE_SESSIONS", ""], getTvActiveSessions, {
        enabled: false,
        refetchOnWindowFocus: false,
        retry: false,
    });

    useQuery(["REQUEST_TV_CODE", ""], requestTvCode, {
        enabled: false,
        refetchOnWindowFocus: false,
        retry: false,
    });

    useQuery(["CHECK_TV_TOKEN", ""], () => checkTvToken(tvRequestInfo?.requestId), {
        enabled: false,
        refetchOnWindowFocus: false,
        retry: false,
    });

    // 4. Functions
    const clearRetryTimer = useCallback(() => {
        if (retryTimerRef.current) {
            clearTimeout(retryTimerRef.current);
            retryTimerRef.current = null;
        }
    }, []);

    const clearStreamReconnectTimer = useCallback(() => {
        if (streamReconnectTimerRef.current) {
            clearTimeout(streamReconnectTimerRef.current);
            streamReconnectTimerRef.current = null;
        }
    }, []);

    const clearSlowNetworkTimer = useCallback(() => {
        if (slowNetworkTimerRef.current) {
            clearTimeout(slowNetworkTimerRef.current);
            slowNetworkTimerRef.current = null;
        }
        setTvBooleans((previousBooleans) =>
            previousBooleans?.isSlowNetwork
                ? { ...previousBooleans, isSlowNetwork: false }
                : previousBooleans
        );
    }, []);

    const startSlowNetworkTimer = useCallback(() => {
        if (slowNetworkTimerRef.current) {
            clearTimeout(slowNetworkTimerRef.current);
        }
        slowNetworkTimerRef.current = setTimeout(() => {
            if (!isMountedRef.current) return;
            setTvBooleans((previousBooleans) => ({
                ...previousBooleans,
                isSlowNetwork: true,
            }));
        }, TV_SLOW_NETWORK_MS);
    }, []);

    const closeStream = useCallback(() => {
        clearStreamReconnectTimer();
        if (streamClientRef.current) {
            streamClientRef.current.close();
            streamClientRef.current = null;
        }
    }, [clearStreamReconnectTimer]);

    const applyActiveSessions = useCallback((responseData) => {
        const activeSessionList = responseData?.result?.activeSessions || [];
        const liveUserIds = [...liveUserIdsRef.current];
        setSessions((previousSessions) => {
            const nextSessions = toSessionMap(activeSessionList, previousSessions);
            liveUserIds.forEach((userId) => {
                if (previousSessions?.[userId]) {
                    nextSessions[userId] = previousSessions[userId];
                } else {
                    delete nextSessions[userId];
                }
            });
            return nextSessions;
        });
    }, []);

    const requestNewCode = useCallback(async () => {
        if (!isMountedRef.current || isRequestingCodeRef.current) return;
        isRequestingCodeRef.current = true;
        clearRetryTimer();

        try {
            startSlowNetworkTimer();
            const response = await queryClient.fetchQuery(
                ["REQUEST_TV_CODE", ""],
                requestTvCode,
                { staleTime: 0 }
            );
            clearSlowNetworkTimer();
            if (!isMountedRef.current) return;

            const tvRequest = response?.data?.result?.tvRequest;
            if (tvRequest?.requestId && tvRequest?.code) {
                const nextExpiresIn = Number(tvRequest?.expiresInSeconds) > 0
                    ? Number(tvRequest?.expiresInSeconds)
                    : TV_DEFAULT_EXPIRES_SECONDS;
                setTvBooleans((previousBooleans) => ({
                    ...previousBooleans,
                    isNetworkError: false,
                    isSlowNetwork: false,
                }));
                setTvRequestInfo({
                    requestId: tvRequest.requestId,
                    code: tvRequest.code,
                    expiresInSeconds: nextExpiresIn,
                });
                setCountdownSeconds(nextExpiresIn);
                setCurrentScreen(TV_SCREENS.CODE);
            } else {
                setTvBooleans((previousBooleans) => ({
                    ...previousBooleans,
                    isNetworkError: true,
                }));
                retryTimerRef.current = setTimeout(() => {
                    requestNewCode();
                }, TV_NETWORK_RETRY_MS);
            }
        } catch (requestError) {
            clearSlowNetworkTimer();
            if (!isMountedRef.current) return;
            setTvBooleans((previousBooleans) => ({
                ...previousBooleans,
                isNetworkError: true,
            }));
            retryTimerRef.current = setTimeout(() => {
                requestNewCode();
            }, TV_NETWORK_RETRY_MS);
        } finally {
            clearSlowNetworkTimer();
            isRequestingCodeRef.current = false;
        }
    }, [clearRetryTimer, clearSlowNetworkTimer, queryClient, startSlowNetworkTimer]);

    const showCodeScreen = useCallback(
        ({ isAccessEnded = false } = {}) => {
            closeStream();
            clearRetryTimer();
            setSessions({});
            setTvSessionInfo(INITIAL_TV_SESSION_INFO);
            setTvRequestInfo(INITIAL_TV_REQUEST_INFO);
            setCountdownSeconds(0);
            setTvBooleans((previousBooleans) => ({
                ...previousBooleans,
                isAccessEnded,
                isConnectionError: false,
            }));
            setCurrentScreen(TV_SCREENS.CODE);
            requestNewCode();
        },
        [clearRetryTimer, closeStream, requestNewCode]
    );

    const checkActiveSession = useCallback(
        async ({ onAuthorized, isInitialCheck = false } = {}) => {
            if (!isMountedRef.current || isCheckingSessionRef.current) return;
            isCheckingSessionRef.current = true;
            clearRetryTimer();

            try {
                startSlowNetworkTimer();
                const response = await queryClient.fetchQuery(
                    ["CHECK_TV_ACTIVE_SESSIONS", ""],
                    getTvActiveSessions,
                    { staleTime: 0 }
                );
                clearSlowNetworkTimer();
                if (!isMountedRef.current) return;

                if (response?.status === 200 || response?.data?.statusCode === 200) {
                    applyActiveSessions(response?.data);
                    setTvBooleans((previousBooleans) => ({
                        ...previousBooleans,
                        isConnectionError: false,
                        isNetworkError: false,
                        isSlowNetwork: false,
                        ...(isInitialCheck ? { isAccessEnded: false } : {}),
                    }));
                    setCurrentScreen(TV_SCREENS.MONITOR);
                    onAuthorized?.();
                } else if (isUnauthorizedStatus(getResponseStatus(response))) {
                    setTvBooleans((previousBooleans) => ({
                        ...previousBooleans,
                        isNetworkError: false,
                        isSlowNetwork: false,
                    }));
                    showCodeScreen({ isAccessEnded: false });
                } else {
                    setTvBooleans((previousBooleans) => ({
                        ...previousBooleans,
                        isNetworkError: true,
                        ...(!isInitialCheck ? { isConnectionError: true } : {}),
                    }));
                    retryTimerRef.current = setTimeout(() => {
                        checkActiveSession({ onAuthorized, isInitialCheck });
                    }, TV_NETWORK_RETRY_MS);
                }
            } catch (sessionError) {
                clearSlowNetworkTimer();
                if (!isMountedRef.current) return;
                const status = getResponseStatus(sessionError);
                if (isUnauthorizedStatus(status)) {
                    setTvBooleans((previousBooleans) => ({
                        ...previousBooleans,
                        isNetworkError: false,
                        isSlowNetwork: false,
                    }));
                    showCodeScreen({ isAccessEnded: false });
                } else {
                    setTvBooleans((previousBooleans) => ({
                        ...previousBooleans,
                        isNetworkError: true,
                        ...(!isInitialCheck ? { isConnectionError: true } : {}),
                    }));
                    retryTimerRef.current = setTimeout(() => {
                        checkActiveSession({ onAuthorized, isInitialCheck });
                    }, TV_NETWORK_RETRY_MS);
                }
            } finally {
                clearSlowNetworkTimer();
                isCheckingSessionRef.current = false;
            }
        },
        [applyActiveSessions, clearRetryTimer, clearSlowNetworkTimer, getTvActiveSessions, queryClient, showCodeScreen, startSlowNetworkTimer]
    );

    const scrollBoard = (direction) => {
        const board = scrollRef.current;
        if (!board?.children?.length) return;
        // Cards have different widths (with or without the scan panel), so move to the next card's edge.
        const start = board.children[0].offsetLeft;
        const offsets = [...board.children].map((card) => card.offsetLeft - start);
        const targetLeft = direction > 0
            ? offsets.find((offset) => offset > board.scrollLeft + 4)
            : offsets.reverse().find((offset) => offset < board.scrollLeft - 4);
        if (targetLeft !== undefined) {
            board.scrollTo({ left: targetLeft, behavior: "smooth" });
        }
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

    const liveUsers = useMemo(() => Object.values(sessions), [sessions]);
    const qrValue = tvRequestInfo?.code ? `${TV_QR_PREFIX}${tvRequestInfo.code}` : "";

    // 5. useEffect hooks
    useEffect(() => {
        const handleOnline = () => {
            setTvBooleans((previousBooleans) => ({
                ...previousBooleans,
                isOffline: false,
                isNetworkError: false,
                isSlowNetwork: false,
            }));
        };

        const handleOffline = () => {
            setTvBooleans((previousBooleans) => ({
                ...previousBooleans,
                isOffline: true,
                isNetworkError: true,
                isConnectionError: true,
            }));
        };

        window.addEventListener("online", handleOnline);
        window.addEventListener("offline", handleOffline);
        return () => {
            window.removeEventListener("online", handleOnline);
            window.removeEventListener("offline", handleOffline);
        };
    }, []);

    useEffect(() => {
        isMountedRef.current = true;
        checkActiveSession({ isInitialCheck: true });

        return () => {
            isMountedRef.current = false;
            clearRetryTimer();
            clearSlowNetworkTimer();
            closeStream();
        };
    }, [checkActiveSession, clearRetryTimer, clearSlowNetworkTimer, closeStream]);

    useEffect(() => {
        if (currentScreen !== TV_SCREENS.CODE || !tvRequestInfo?.requestId) return undefined;
        if (countdownSeconds <= 0) {
            requestNewCode();
            return undefined;
        }

        const countdownTimerId = setTimeout(() => {
            setCountdownSeconds((previousSeconds) => Math.max(0, previousSeconds - 1));
        }, 1000);

        return () => clearTimeout(countdownTimerId);
    }, [countdownSeconds, currentScreen, requestNewCode, tvRequestInfo?.requestId]);

    useEffect(() => {
        if (currentScreen !== TV_SCREENS.CODE || !tvRequestInfo?.requestId) return undefined;

        let isCancelled = false;
        let pollTimerId = null;

        const scheduleNextPoll = () => {
            if (isCancelled) return;
            pollTimerId = setTimeout(runPoll, TV_POLL_INTERVAL_MS);
        };

        const runPoll = async () => {
            if (isCancelled) return;

            try {
                const response = await queryClient.fetchQuery(
                    ["CHECK_TV_TOKEN", tvRequestInfo.requestId],
                    () => checkTvToken(tvRequestInfo.requestId),
                    { staleTime: 0 }
                );
                if (isCancelled) return;

                const tvToken = response?.data?.result?.tvToken;
                const tokenStatus = tvToken?.status;
                setTvBooleans((previousBooleans) =>
                    previousBooleans?.isNetworkError
                        ? { ...previousBooleans, isNetworkError: false }
                        : previousBooleans
                );

                if (tokenStatus === TV_TOKEN_STATUS.CONNECTED) {
                    setTvSessionInfo({
                        tvId: tvToken?.tvId || "",
                        tvName: tvToken?.tvName || "",
                        expiresAt: tvToken?.expiresAt || "",
                    });
                    setTvRequestInfo(INITIAL_TV_REQUEST_INFO);
                    setCountdownSeconds(0);
                    setTvBooleans((previousBooleans) => ({
                        ...previousBooleans,
                        isAccessEnded: false,
                        isConnectionError: false,
                    }));
                    checkActiveSession({ isInitialCheck: false });
                    return;
                }

                if (tokenStatus === TV_TOKEN_STATUS.EXPIRED) {
                    requestNewCode();
                    return;
                }

                scheduleNextPoll();
            } catch (pollError) {
                if (isCancelled) return;
                const status = getResponseStatus(pollError);
                if (isUnauthorizedStatus(status)) {
                    requestNewCode();
                    return;
                }
                if (!status) {
                    setTvBooleans((previousBooleans) => ({
                        ...previousBooleans,
                        isNetworkError: true,
                    }));
                }
                scheduleNextPoll();
            }
        };

        pollTimerId = setTimeout(runPoll, TV_POLL_INTERVAL_MS);

        return () => {
            isCancelled = true;
            if (pollTimerId) clearTimeout(pollTimerId);
        };
    }, [checkActiveSession, currentScreen, queryClient, requestNewCode, tvRequestInfo?.requestId]);

    useEffect(() => {
        if (currentScreen !== TV_SCREENS.MONITOR) return undefined;

        let isEffectActive = true;

        const startTvStream = () => {
            if (!isEffectActive) return;
            closeStream();

            const streamClient = connectEventStream({
                url: MONITOR_LIVE_STREAM_URL,
                credentials: "include",
                autoReconnect: false,
                listeners: {
                    "session-update": (event) => {
                        try {
                            const updatedSession = JSON.parse(event.data);
                            if (!updatedSession?.userId) return;
                            liveUserIdsRef.current.add(updatedSession.userId);
                            setSessions((previousSessions) => ({
                                ...previousSessions,
                                [updatedSession.userId]: withPanelView(
                                    updatedSession,
                                    previousSessions?.[updatedSession.userId]
                                ),
                            }));
                            setTvBooleans((previousBooleans) => ({
                                ...previousBooleans,
                                isConnectionError: false,
                            }));
                        } catch (parseError) {
                            console.error("Failed to parse session-update event", parseError);
                        }
                    },
                    "session-ended": (event) => {
                        try {
                            const payload = JSON.parse(event.data);
                            if (!payload?.userId) return;
                            liveUserIdsRef.current.add(payload.userId);
                            setSessions((previousSessions) => {
                                if (!(payload.userId in previousSessions)) return previousSessions;
                                const nextSessions = { ...previousSessions };
                                delete nextSessions[payload.userId];
                                return nextSessions;
                            });
                        } catch (parseError) {
                            console.error("Failed to parse session-ended event", parseError);
                        }
                    },
                    "tv-revoked": () => {
                        showCodeScreen({ isAccessEnded: true });
                    },
                },
                onOpen: () => {
                    if (!isEffectActive) return;
                    setTvBooleans((previousBooleans) => ({
                        ...previousBooleans,
                        isConnectionError: false,
                    }));
                },
                onError: (streamError) => {
                    if (!isEffectActive) return;
                    if (isUnauthorizedStatus(streamError?.status)) {
                        showCodeScreen({ isAccessEnded: false });
                        return;
                    }

                    setTvBooleans((previousBooleans) => ({
                        ...previousBooleans,
                        isConnectionError: true,
                    }));

                    checkActiveSession({
                        isInitialCheck: false,
                        onAuthorized: () => {
                            if (!isEffectActive) return;
                            clearStreamReconnectTimer();
                            streamReconnectTimerRef.current = setTimeout(() => {
                                startTvStream();
                            }, TV_NETWORK_RETRY_MS);
                        },
                    });
                },
            });

            streamClientRef.current = streamClient;
        };

        startTvStream();

        return () => {
            isEffectActive = false;
            closeStream();
        };
    }, [checkActiveSession, clearStreamReconnectTimer, closeStream, currentScreen, showCodeScreen]);

    useEffect(() => {
        if (currentScreen !== TV_SCREENS.MONITOR || !tvSessionInfo?.expiresAt) {
            return undefined;
        }

        const expiryTimestamp = dayjs(tvSessionInfo.expiresAt).valueOf();
        if (!Number.isFinite(expiryTimestamp)) return undefined;

        const verifyExpiry = () => {
            if (Date.now() >= expiryTimestamp) {
                showCodeScreen({ isAccessEnded: true });
            }
        };

        verifyExpiry();
        const expiryIntervalId = setInterval(verifyExpiry, TV_EXPIRY_CHECK_INTERVAL_MS);

        return () => clearInterval(expiryIntervalId);
    }, [currentScreen, showCodeScreen, tvSessionInfo?.expiresAt]);

    useEffect(() => {
        if (currentScreen !== TV_SCREENS.MONITOR) return undefined;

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
    }, [currentScreen]);

    const networkStatus = tvBooleans?.isOffline || tvBooleans?.isNetworkError
        ? {
              type: "offline",
              title: TV_COPY.offlineTitle,
              subtitle: TV_COPY.offlineSubtitle,
              code: TV_COPY.offlineCode,
          }
        : tvBooleans?.isSlowNetwork
        ? {
              type: "slow",
              title: TV_COPY.slowTitle,
              subtitle: TV_COPY.slowSubtitle,
              code: TV_COPY.slowCode,
          }
        : null;

    const networkBanner = tvBooleans?.isOffline
        ? { text: TV_COPY.networkDisconnected || TV_COPY.offlineSubtitle, isSlow: false }
        : tvBooleans?.isConnectionError || tvBooleans?.isNetworkError
        ? { text: TV_COPY.connectionLost, isSlow: false }
        : tvBooleans?.isSlowNetwork
        ? { text: TV_COPY.networkSlow || TV_COPY.slowSubtitle, isSlow: true }
        : null;

    // 6. Return JSX
    if (currentScreen === TV_SCREENS.CHECKING) {
        return (
            <div className="tv-login-page">
                <div className="tv-login-card">
                    {networkStatus ? (
                        <div
                            className={`tv-dino-notice tv-dino-notice--full tv-dino-notice--${networkStatus.type}`}
                            role="status"
                        >
                            <TvDinoIcon />
                            <h2 className="tv-dino-title">{networkStatus.title}</h2>
                            <p className="tv-dino-subtitle">{networkStatus.subtitle}</p>
                            <span className="tv-dino-code">{networkStatus.code}</span>
                        </div>
                    ) : (
                        <p className="tv-login-checking">{TV_COPY.checkingStatus}</p>
                    )}
                </div>
            </div>
        );
    }

    if (currentScreen === TV_SCREENS.CODE) {
        return (
            <div className="tv-login-page">
                <div className="tv-login-card">
                    <div className="tv-login-qr-column">
                        <div className="tv-login-qr-frame">
                            {qrValue ? (
                                <UiQRCode
                                    value={qrValue}
                                    size={300}
                                    color="#1D1D41"
                                    bgColor="#FFFFFF"
                                    bordered={false}
                                    type="svg"
                                />
                            ) : (
                                <div className="tv-login-qr-placeholder" />
                            )}
                        </div>
                        <p className="tv-login-scan-label">{TV_COPY.scanLabel}</p>
                    </div>

                    <div className="tv-login-content">
                        <div className="tv-login-brand">
                            <img
                                src={tl_pdf_logo}
                                alt="TechLambdas"
                                className="tv-login-brand-logo"
                            />
                            {packageJson?.version && (
                                <span className="tv-monitor-brand-version">
                                    {packageJson.version}
                                </span>
                            )}
                        </div>
                        {networkStatus && (
                            <div
                                className={`tv-dino-notice tv-dino-notice--${networkStatus.type}`}
                                role="status"
                            >
                                <TvDinoIcon />
                                <div className="tv-dino-text">
                                    <div className="tv-dino-title">{networkStatus.title}</div>
                                    <div className="tv-dino-subtitle">{networkStatus.subtitle}</div>
                                    <span className="tv-dino-code">{networkStatus.code}</span>
                                </div>
                            </div>
                        )}
                        {tvBooleans?.isAccessEnded && (
                            <div className="tv-access-ended-banner" role="alert">
                                {TV_COPY.accessEnded}
                            </div>
                        )}
                        <h1 className="tv-login-title">{TV_COPY.title}</h1>
                        <p className="tv-login-instructions">{TV_COPY.instructions}</p>
                        <p className="tv-login-code">
                            {tvRequestInfo?.code || "---- ----"}
                        </p>
                        <p className="tv-login-countdown">
                            {TV_COPY.countdownPrefix}
                            <strong>{formatCountdown(countdownSeconds)}</strong>
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="tv-monitor-screen">
            <div className="monitor-screen">
                <div className="monitor-fixed-top">
                    <div className="monitor-header">
                        <div className="monitor-header-titles">
                            <h2>{TV_COPY.monitorTitle}</h2>
                            <p>{TV_COPY.monitorSubtitle}</p>
                        </div>
                        <div className="tv-monitor-brand">
                            <img
                                src={tl_pdf_logo}
                                alt="TechLambdas"
                                className="tv-monitor-brand-logo"
                            />
                            {packageJson?.version && (
                                <span className="tv-monitor-brand-version">
                                    {packageJson.version}
                                </span>
                            )}
                        </div>
                    </div>

                    {networkBanner && (
                        <div
                            className={`monitor-connection-warning ${
                                networkBanner.isSlow ? "monitor-connection-warning--slow" : ""
                            }`}
                        >
                            {networkBanner.text}
                        </div>
                    )}

                    <div className="monitor-active-user-row">
                        <span className="monitor-active-user-label">
                            {TV_COPY.activeUserLabel}
                        </span>
                        <span className="active-user-count">{liveUsers?.length || 0}</span>
                    </div>
                </div>

                <div className="parts-verification-board-wrap">
                    <button
                        type="button"
                        className="board-nav-arrow board-nav-arrow--prev"
                        onClick={() => scrollBoard(-1)}
                    >
                        <ArrowLeftOutlined />
                    </button>
                    <div className="parts-verification-board" ref={scrollRef}>
                        {liveUsers?.map((session) => (
                            <div
                                className={`user-group ${session?.panelView ? "has-scan-panel" : ""}`}
                                key={session?.userId}
                            >
                                <div className="user-panel">
                                    <div className="user-panel-header">
                                        <img
                                            src={user_icon}
                                            alt={session?.userName || "User"}
                                            loading="lazy"
                                            className="user-avatar"
                                        />
                                        <span className="user-name">{session?.userName}</span>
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
                                                    <img
                                                        className="stat-pill-icon"
                                                        src={totalPartsIcon}
                                                        alt="Total parts"
                                                        loading="lazy"
                                                    />
                                                </span>
                                            </div>
                                            <div className="stat-pill stat-pill--verified">
                                                <span className="stat-pill-label">Verified Qty</span>
                                                <span className="stat-pill-value">
                                                    {session?.verifiedQty ?? 0}
                                                    <img
                                                        className="stat-pill-icon"
                                                        src={verifyPartsIcon}
                                                        alt="Verified parts"
                                                        loading="lazy"
                                                    />
                                                </span>
                                            </div>
                                            <div className="stat-pill stat-pill--pending">
                                                <span className="stat-pill-label">Pending Qty</span>
                                                <span className="stat-pill-value">
                                                    {session?.pendingQty ?? 0}
                                                    <img
                                                        className="stat-pill-icon"
                                                        src={pendingPartsIcon}
                                                        alt="Pending parts"
                                                        loading="lazy"
                                                    />
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="user-panel-body">
                                        <UiTable
                                            className="parts-table"
                                            columns={partColumns}
                                            dataSource={session?.partDetails || []}
                                            rowKey="partId"
                                            pagination={false}
                                            scroll={{ y: 1 }}
                                            rowClassName={(record) =>
                                                record?.status === "NOT_MATCHED" ? "row-pending" : ""
                                            }
                                        />
                                    </div>
                                </div>
                                <SessionPanel session={session} />
                            </div>
                        ))}
                    </div>
                    <button
                        type="button"
                        className="board-nav-arrow board-nav-arrow--next"
                        onClick={() => scrollBoard(1)}
                    >
                        <ArrowRightOutlined />
                    </button>
                </div>
            </div>
            <button
                type="button"
                className="tv-refresh-button"
                onClick={triggerRefresh}
                aria-label="Refresh app"
                title="Refresh (F5 / Red / 0)"
            >
                <ReloadOutlined aria-hidden="true" />
                <span>Refresh</span>
            </button>
        </div>
    );
};

export default TvLogin;
