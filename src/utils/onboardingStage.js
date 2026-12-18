/**
 * Shared stage resolver and visual identity helpers for the HR Onboarding list
 * (/hr-onboarding) and Candidate Workspace (/hr-onboarding/candidate/:id).
 * Single source of truth so stage chip, next action, and 4-step stepper stay aligned.
 */

export const AVATAR_TINT_PALETTE = [
  { bg: "#EEF2FF", text: "#3730A3", border: "#C7D2FE" },
  { bg: "#ECFDF5", text: "#047857", border: "#A7F3D0" },
  { bg: "#EFF6FF", text: "#1D4ED8", border: "#BFDBFE" },
  { bg: "#FFFBEB", text: "#B45309", border: "#FDE68A" },
  { bg: "#FDF2F8", text: "#BE185D", border: "#FBCFE8" },
  { bg: "#F5F3FF", text: "#6D28D9", border: "#DDD6FE" },
];

export const getAvatarTint = (name = "") => {
  const s = String(name || "C").trim();
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TINT_PALETTE[hash % AVATAR_TINT_PALETTE.length];
};

export const toTitleCase = (str = "") =>
  String(str || "")
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

export const resolveOnboardingStage = ({
  status = "ONBOARDING",
  lifecycleStatus = "ONBOARDING",
  mandatorySectionsPassed,
  mandatoryValidCount = 0,
  mandatoryTotalCount = 0,
  validationPassed = false,
  checklistCompletedCount = 0,
  checklistTotalCount = 0,
  requireHrChecklistBeforeComplete = true,
  hasLogin = false,
  isFastTrack = false,
} = {}) => {
  const upperStatus = String(status || "ONBOARDING").toUpperCase();
  const upperLifecycle = String(lifecycleStatus || "ONBOARDING").toUpperCase();

  const isActivated = Boolean(
    isFastTrack ||
      upperStatus === "COMPLETED" ||
      upperStatus === "ACTIVE" ||
      upperLifecycle === "ACTIVE"
  );

  const detailsDone = Boolean(
    isActivated ||
      (typeof mandatorySectionsPassed === "boolean"
        ? mandatorySectionsPassed
        : mandatoryTotalCount > 0
          ? mandatoryValidCount >= mandatoryTotalCount
          : validationPassed)
  );

  const verificationOptional = requireHrChecklistBeforeComplete === false;
  const checklistDone =
    checklistTotalCount > 0 ? checklistCompletedCount >= checklistTotalCount : true;
  const verificationDone = Boolean(isActivated || verificationOptional || checklistDone);
  const activationDone = isActivated;
  const loginDone = Boolean(isFastTrack || hasLogin);

  const currentStep = !detailsDone
    ? 1
    : !verificationDone
      ? 2
      : !activationDone
        ? 3
        : !loginDone
          ? 4
          : 5;

  let stageKey = "IN_PROGRESS";
  let stageLabel = "Details pending";
  let tone = "warning";
  let actionLabel = "Continue";
  let actionType = "continue_details";
  let needsHrAction = false;

  if (currentStep === 5) {
    stageKey = "COMPLETED";
    stageLabel = "Active";
    tone = "success";
    actionLabel = "View profile";
    actionType = "view_profile";
    needsHrAction = false;
  } else if (currentStep === 4) {
    stageKey = "WAITING_FOR_LOGIN";
    stageLabel = "Waiting for login";
    tone = "success";
    actionLabel = "Give login";
    actionType = "give_login";
    needsHrAction = true;
  } else if (currentStep === 3) {
    stageKey = "READY_FOR_ACTIVATE";
    stageLabel = "Ready to activate";
    tone = "info";
    actionLabel = "Activate";
    actionType = "activate";
    needsHrAction = true;
  } else if (currentStep === 2) {
    stageKey = "VERIFICATION_PENDING";
    stageLabel = "HR verification";
    tone = "warning";
    actionLabel = "Verify";
    actionType = "verify";
    needsHrAction = true;
  }

  return {
    currentStep,
    isActivated,
    detailsDone,
    verificationOptional,
    checklistDone,
    verificationDone,
    activationDone,
    loginDone,
    stageKey,
    stageLabel,
    tone,
    actionLabel,
    actionType,
    needsHrAction,
  };
};
