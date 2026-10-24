import SettingsDeferred from "./settings-deferred";
// No identity/data is serialized. The Worker gateway protects this shell.
export const dynamic="force-static";
export default function SettingsPage(){return <SettingsDeferred/>;}
