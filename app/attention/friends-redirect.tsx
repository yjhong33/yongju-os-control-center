"use client";
import { useEffect } from "react";

/** Friends' build: Attention reads the owner's Gmail, so the tab is not offered; an old link goes Home. */
export default function FriendsRedirect() {
  useEffect(() => { window.location.replace("/"); }, []);
  return <p className="v2-meta" data-private-shell-loading="" role="status">Opening Home…</p>;
}
