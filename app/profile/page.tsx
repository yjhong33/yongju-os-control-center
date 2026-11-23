import ProfileDeferred from "./profile-deferred";
// My page (friends' build, 2026-11-23). Data-free build shell: the gateway authenticates the route and the screen
// loads the profile, 30-day progress and connection status in the browser.
export const dynamic = "force-static";
export default function ProfilePage() { return <ProfileDeferred />; }
