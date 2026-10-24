"use client";

import Link, { type LinkProps } from "next/link";
import { useRouter } from "next/navigation";
import type { AnchorHTMLAttributes, PointerEvent, ReactNode } from "react";
import { prepareNavigation } from "./navigation-intent";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & LinkProps & { children: ReactNode };

/** Keep Next Link behavior; begin this destination's code and safe reads only on direct user intent. */
export default function IntentLink({ href, onPointerDown, onFocus, children, ...props }: Props) {
  const router = useRouter();
  const destination = typeof href === "string" ? href : href.pathname ?? "";
  const prepare = (event: PointerEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || ("button" in event && event.button !== 0)) return;
    router.prefetch(destination);
    prepareNavigation(destination);
  };
  return <Link {...props} href={href} onPointerDown={event => { onPointerDown?.(event); prepare(event); }} onFocus={event => { onFocus?.(event); if (!event.defaultPrevented) { router.prefetch(destination); prepareNavigation(destination); } }}>{children}</Link>;
}
