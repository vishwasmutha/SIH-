import { createContext, useContext, useEffect, useRef, useState } from "react";
import { WS_URL } from "../config";

const LiveEventsContext = createContext(null);

const RECONNECT_MS = 3000;
const MAX_EVENTS = 20;

export function LiveEventsProvider({ children }) {
  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState([]);
  const listenersRef = useRef(new Set());

  useEffect(() => {
    let socket;
    let timer;
    let cancelled = false;

    function connect() {
      socket = new WebSocket(WS_URL);
      socket.onopen = () => setConnected(true);
      socket.onclose = () => {
        setConnected(false);
        if (!cancelled) timer = setTimeout(connect, RECONNECT_MS);
      };
      socket.onerror = () => socket.close();
      socket.onmessage = (msg) => {
        try {
          const data = JSON.parse(msg.data);
          setEvents((prev) => [{ ...data, id: crypto.randomUUID(), at: Date.now() }, ...prev].slice(0, MAX_EVENTS));
          for (const fn of listenersRef.current) fn(data);
        } catch {
          // ignore malformed frames
        }
      };
    }
    connect();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      socket?.close();
    };
  }, []);

  function subscribe(fn) {
    listenersRef.current.add(fn);
    return () => listenersRef.current.delete(fn);
  }

  return (
    <LiveEventsContext.Provider value={{ connected, events, subscribe }}>
      {children}
    </LiveEventsContext.Provider>
  );
}

export function useLiveEvents() {
  const ctx = useContext(LiveEventsContext);
  if (!ctx) throw new Error("useLiveEvents must be used within LiveEventsProvider");
  return ctx;
}
