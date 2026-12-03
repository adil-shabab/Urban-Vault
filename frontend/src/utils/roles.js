// What each role can meaningfully see. Mirrors backend visibility (tickets/services.py):
// a technician only sees tickets while they are assigned, so "waiting for a technician" never applies to them.
const OPEN_STAGES = ["PENDING_ASSIGNMENT", "PENDING_ASSESSMENT", "PENDING_POC_REVIEW"];

/** Only department heads and technicians ever have tickets waiting on them. */
export const canBeWaitedOn = (role) => role === "DEPT_POC" || role === "WORKER";

/** Open stages a role can actually have tickets in. */
export const openStagesFor = (role) => (role === "WORKER" ? OPEN_STAGES.slice(1) : OPEN_STAGES);

/** List filters that are useful for a role (others are hidden even if the data allows them). */
export const filterKeysFor = (role) =>
  ({
    CLIENT: ["department"],
    FACILITY_MANAGER: ["client", "department"],
    DEPT_POC: ["client", "facility_manager"],
    WORKER: ["client"],
  })[role] || [];
