import OnboardingFlow from "./onboarding-flow";
import "./onboarding.css";

// Data-free build shell (friends' build onboarding, docs/onboarding/HANDOFF.md). The gateway authenticates the route;
// profile and connection status load in the browser from /api/onboarding, /api/calendar/status and /api/gmail/status.
export const dynamic = "force-static";
export default function OnboardingPage() { return <OnboardingFlow />; }
