import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "./StateToast";

/**
 * Global network/server status listener.
 *
 * All connection messages are routed through the unified StateToast system,
 * so offline, restored and server-outage states use the exact same white
 * accent-bar card as every other notification in the application.
 */
export default function NetworkStatusListener() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const isErrorRoute = ["/offline", "/no-network", "/server-down", "/500"].includes(
      location.pathname
    );
    if (isErrorRoute) return undefined;

    const handleOnline = () => {
      toast.dismiss("network-offline");
      toast.dismiss("network-server-error");
      toast.success("Connection restored", "You are back online.", {
        id: "network-restored",
      });
    };

    const handleOffline = () => {
      toast.dismiss("network-restored");
      toast.warning("You are currently offline", "Changes are preserved locally.", {
        id: "network-offline",
        action: { label: "Diagnose", onClick: () => navigate("/offline") },
      });
    };

    const handleServerError = () => {
      toast.error(
        "Server is temporarily unreachable",
        "We are auto-reconnecting. Please try again in a moment.",
        {
          id: "network-server-error",
          action: { label: "Check Status", onClick: () => navigate("/server-down") },
        }
      );
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("teamhub:server-error", handleServerError);

    if (!navigator.onLine) handleOffline();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("teamhub:server-error", handleServerError);
    };
  }, [location.pathname, navigate]);

  return null;
}
