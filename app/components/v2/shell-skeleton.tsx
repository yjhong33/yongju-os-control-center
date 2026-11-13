import AppShell from "./app-shell";

type Active = "home" | "projects" | "settings" | "calendar" | "attention";
/**
 * UX-15 loading frame: the real app shell (same brand, tabs and spacing) with quiet neutral blocks while a screen's code or
 * first data loads. It replaces the separate full-screen launch page, so start-up goes system splash → this frame → the
 * screen, in the same dark (or light) page colour, with the logo in one place. No user data, no minimum display time.
 */
export default function ShellSkeleton({ active, error, retry }: { active: Active; error?: unknown; retry?: () => void }) {
  return <AppShell active={active} skeleton maxWidth={active === "home" ? 1160 : 1100}>
    {error ? <div role="alert" className="v2-panel"><p className="v2-body" style={{ margin: 0 }}>Couldn’t load this screen. Your saved records are safe.</p>
      {retry && <button type="button" className="v2-btn" onClick={retry}>Try again</button>}</div>
      : <div className="v2-skeleton v2-loading-frame" role="status" aria-label="Loading" data-private-shell-loading="">
        <span className="v2-skel v2-skel-title" /><span className="v2-skel v2-skel-line" />
        <span className="v2-skel v2-skel-card" /><span className="v2-skel v2-skel-card" />
      </div>}
  </AppShell>;
}
