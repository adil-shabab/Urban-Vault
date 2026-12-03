// One place that maps domain concepts to Font Awesome icons.
import {
  faArrowRightArrowLeft,
  faBolt,
  faBriefcase,
  faBroom,
  faBuildingUser,
  faCircleCheck,
  faClipboardCheck,
  faComment,
  faDroplet,
  faGlobe,
  faHelmetSafety,
  faHourglassHalf,
  faLaptopCode,
  faLightbulb,
  faMugHot,
  faPlus,
  faPrint,
  faRestroom,
  faRoute,
  faScrewdriverWrench,
  faSnowflake,
  faTrashCan,
  faUserCheck,
  faUserPlus,
  faUserTie,
  faVideo,
  faWifi,
  faWrench,
} from "@fortawesome/free-solid-svg-icons";

const ISSUE_ICONS = {
  "ac not cooling": faSnowflake,
  "lights flickering": faLightbulb,
  "power outage": faBolt,
  "water leakage": faDroplet,
  "internet not working": faGlobe,
  "wi-fi slow": faWifi,
  "printer not working": faPrint,
  "projector issue": faVideo,
  "pantry not cleaned": faMugHot,
  "washroom not clean": faRestroom,
  "garbage not cleared": faTrashCan,
};
export const issueIcon = (name = "") => ISSUE_ICONS[name.toLowerCase()] || faWrench;

const DEPARTMENT_ICONS = { technical: faScrewdriverWrench, it: faLaptopCode, housekeeping: faBroom };
export const departmentIcon = (name = "") => DEPARTMENT_ICONS[name.toLowerCase()] || faWrench;

export const ROLE_META = {
  CLIENT: { icon: faBriefcase, title: "Client", blurb: "Report problems in your office and track them." },
  FACILITY_MANAGER: { icon: faBuildingUser, title: "Facility manager", blurb: "Raise tickets for clients and watch your buildings." },
  DEPT_POC: { icon: faUserTie, title: "Department head", blurb: "Pick the right technician or forward to another team." },
  WORKER: { icon: faHelmetSafety, title: "Technician", blurb: "See your assigned jobs and report what you found." },
};

export const STATUS_ICONS = {
  PENDING_ASSIGNMENT: faHourglassHalf,
  PENDING_ASSESSMENT: faScrewdriverWrench,
  PENDING_POC_REVIEW: faUserCheck,
  RESOLVED: faCircleCheck,
};

export const ACTIVITY_ICONS = {
  CREATED: faPlus,
  AUTO_ASSIGNED: faRoute,
  WORKER_ASSIGNED: faUserPlus,
  DEPARTMENT_CHANGED: faArrowRightArrowLeft,
  STATUS_CHANGED: faClipboardCheck,
  RESOLVED: faCircleCheck,
  COMMENTED: faComment,
};
