export const customStyles = (style) => {
  const {
    fs: fontSize,
    c: color,
    fw: fontFamily,
    m: margin,
    h: height,
    w: width,
    br: borderRadius,
    bg: backgroundColor,
    dply: display,
    jc: justifyContent,
    b: border,
    bs: boxShadow,
    p: padding,
    pt: paddingTop,
  } = style;
  return {
    fontSize,
    color,
    fontFamily,
    margin,
    height,
    width,
    borderRadius,
    backgroundColor,
    display,
    justifyContent,
    border,
    boxShadow,
    padding,
    paddingTop,
  };
};

export const filterKeys = (mainObject, objectToFilter) => {
  const filteredObject = {};

  for (const key in mainObject) {
    if (objectToFilter.hasOwnProperty(key)) {
      filteredObject[key] = objectToFilter[key];
    }
  }

  return filteredObject;
};

export const connectEventStream = ({
  url,
  headers = {},
  credentials = "include",
  listeners = {},
  onOpen,
  onError,
  autoReconnect = false,
  reconnectDelayMs = 3000,
}) => {
  let isClosed = false;
  let activeController = null;
  let reconnectTimerId = null;

  const scheduleReconnect = () => {
    if (isClosed || !autoReconnect) return;
    if (reconnectTimerId) clearTimeout(reconnectTimerId);
    reconnectTimerId = setTimeout(() => {
      startStream();
    }, reconnectDelayMs);
  };

  const dispatchEvent = (eventName, dataLines) => {
    if (!dataLines.length) return;
    const handler = listeners?.[eventName];
    if (typeof handler === "function") {
      handler({ type: eventName, data: dataLines.join("\n") });
    }
  };

  const startStream = async () => {
    if (isClosed) return;
    activeController = new AbortController();

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "text/event-stream",
          ...headers,
        },
        credentials,
        signal: activeController.signal,
      });

      if (isClosed) return;

      if (!response?.ok) {
        const status = response?.status ?? null;
        onError?.({ status, isHttpError: true });
        if (status !== 401 && status !== 403) {
          scheduleReconnect();
        }
        return;
      }

      if (!response?.body) {
        onError?.({ status: null, isDisconnect: true });
        scheduleReconnect();
        return;
      }

      onOpen?.();

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let eventName = "message";
      let dataLines = [];

      while (!isClosed) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r\n|\n|\r/);
        buffer = lines.pop() ?? "";

        for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
          const line = lines[lineIndex];

          if (line === "") {
            dispatchEvent(eventName, dataLines);
            eventName = "message";
            dataLines = [];
            continue;
          }

          if (line.startsWith(":")) {
            continue;
          }

          const separatorIndex = line.indexOf(":");
          const field = separatorIndex === -1 ? line : line.slice(0, separatorIndex);
          const rawValue = separatorIndex === -1 ? "" : line.slice(separatorIndex + 1);
          const fieldValue = rawValue.startsWith(" ") ? rawValue.slice(1) : rawValue;

          if (field === "event") {
            eventName = fieldValue || "message";
          } else if (field === "data") {
            dataLines.push(fieldValue);
          }
        }
      }

      if (!isClosed) {
        onError?.({ status: null, isDisconnect: true });
        scheduleReconnect();
      }
    } catch (streamError) {
      if (isClosed || streamError?.name === "AbortError") return;
      onError?.({ status: null, error: streamError, isNetworkError: true });
      scheduleReconnect();
    }
  };

  startStream();

  return {
    close: () => {
      isClosed = true;
      if (reconnectTimerId) {
        clearTimeout(reconnectTimerId);
        reconnectTimerId = null;
      }
      if (activeController) {
        activeController.abort();
        activeController = null;
      }
    },
  };
};
