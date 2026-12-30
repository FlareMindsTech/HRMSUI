import { useEffect, useRef } from "react";
import { useOptionalSocket } from "../../../../context/SocketContext";

/**
 * Re-runs `refresh` when anyone in the company changes a task, sprint,
 * daily report or time log. Returns whether live updates are connected.
 */
export default function useProjectLive(refresh) {
  const ctx = useOptionalSocket();
  const socket = ctx?.socket;
  const latest = useRef(refresh);
  latest.current = refresh;
  useEffect(() => {
    if (!socket) return undefined;
    let timer = null;
    const onActivity = () => {
      clearTimeout(timer);
      timer = setTimeout(() => latest.current && latest.current({ silent: true }), 700);
    };
    socket.on("project:activity", onActivity);
    return () => {
      clearTimeout(timer);
      socket.off("project:activity", onActivity);
    };
  }, [socket]);
  return Boolean(ctx?.connected);
}
