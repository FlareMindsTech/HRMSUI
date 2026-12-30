import { useMemo } from "react";
import { useSelector } from "react-redux";
import { selectAuthUser } from "../redux/slices/authSlice";
import { useBranch } from "../context/BranchContext";
import { resolveMediaUrl } from "../config/brand";

/** The customer company's own name, logo and initials (shown in the top bar). */
export default function useOrgBrand() {
  const user = useSelector(selectAuthUser);
  const { organization } = useBranch() || {};
  return useMemo(() => {
    const name =
      organization?.displayName ||
      organization?.organizationName ||
      user?.organizationName ||
      user?.organization?.organizationName ||
      "";
    const logo = resolveMediaUrl(
      organization?.logo ||
        organization?.logoUrl ||
        organization?.branding?.logo ||
        user?.organizationLogo ||
        user?.organization?.logo ||
        user?.organization?.logoUrl ||
        ""
    );
    const initials =
      name
        .trim()
        .split(/\s+/)
        .map((part) => part[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase() || "O";
    return { name, logo, initials };
  }, [organization, user]);
}
