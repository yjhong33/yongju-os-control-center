/** Data-free launch artwork, using the existing YH mark and dark app palette. */
export default function LaunchScreen() {
  return <main className="yh-launch" role="status" aria-label="Opening YH manager" data-private-shell-loading="">
    <span className="yh-launch-mark" aria-hidden="true">YH</span>
    <h1>YH manager</h1><p>Opening your workspace…</p>
    <span className="yh-launch-footer" aria-hidden="true">YOUR PERSONAL WORKSPACE</span>
  </main>;
}
