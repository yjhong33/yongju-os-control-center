"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True only after hydration. Lets forms/buttons stay disabled until their handlers are attached. */
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
