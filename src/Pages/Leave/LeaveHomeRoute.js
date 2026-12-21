import { Navigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  useHasPermission,
  selectAuthUser,
  selectAuthMenus,
  selectAuthPermissions,
} from "../../redux/slices/authSlice";
import { buildAccessContext, isSelfServiceIdentity } from "../../config/accessRules";
import MyLeave from "./MyLeave";

const LEGACY_LEAVE_TABS = {
  "my-leave": "/leave",
  approvals: "/leave/approvals",
  team: "/leave/approvals?filter=team",
  all: "/leave/all",
  calendar: "/leave/calendar",
  workflow: "/approval-workflows",
};

export default function LeaveHomeRoute() {
  const location = useLocation();
  const hasPermission = useHasPermission();
  const user = useSelector(selectAuthUser);
  const menus = useSelector(selectAuthMenus);
  const permissions = useSelector(selectAuthPermissions);
  const access = buildAccessContext(user, menus, permissions);
  const tab = new URLSearchParams(location.search).get("tab");

  if (tab && LEGACY_LEAVE_TABS[tab]) {
    const target = LEGACY_LEAVE_TABS[tab];
    if (target === "/approval-workflows" && !hasPermission("approval.configure")) {
      return <Navigate to="/leave" replace />;
    }
    return <Navigate to={target} replace />;
  }

  if (isSelfServiceIdentity(access) && hasPermission("leave.read.own")) return <MyLeave />;
  if (hasPermission("leave.approve") || hasPermission("leave.reject")) {
    return <Navigate to="/leave/approvals" replace />;
  }
  if (hasPermission("leave.read.all")) return <Navigate to="/leave/all" replace />;
  if (hasPermission("leave.read.team")) return <Navigate to="/leave/calendar" replace />;

  return <Navigate to="/no-access" replace />;
}
