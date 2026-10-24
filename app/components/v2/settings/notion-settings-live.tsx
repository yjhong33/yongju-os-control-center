"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import NotionSettingsView, { type NotionSettingsActions, type NotionSettingsModel } from "./notion-settings-view";
import type { AppProject } from "./project-links";
import { NotionApiError, createNotionHttpSource, describeNotionError } from "@/lib/integrations/notion-settings.mjs";

type Preview = { previewId: string; previewVersion: number; ids: string[]; versions: Record<string, number>; requestKey: string };
type ApiState = "loading" | "ready" | "route_missing" | "unauthenticated" | "forbidden" | "invalid_response" | "server_error" | "unavailable";

function apiStateFor(error: unknown): ApiState {
  if (!(error instanceof NotionApiError)) return "unavailable";
  if (error.code === "route_missing") return "route_missing";
  if (error.status === 401 || error.code === "unauthenticated") return "unauthenticated";
  if (error.status === 403 || ["permission_error", "origin_rejected"].includes(error.code)) return "forbidden";
  if (error.code === "invalid_api_response") return "invalid_response";
  if (error.status >= 500 || error.code === "server_error") return "server_error";
  return "unavailable";
}

function initialLoadErrorCode(error: unknown): string {
  const state = apiStateFor(error);
  if (state === "forbidden") return "api_forbidden";
  if (state === "server_error") return "server_error";
  return error instanceof NotionApiError ? error.code : "request_failed";
}

/**
 * Real settings page wrapper. Starts from the server model (stored values only) and asks the confirmed BE-8 API
 * (docs/contracts/notion-app-api.md) for live state. Actions are wired only after a successful load, while API
 * absence, authentication, permission, response-format, and server failures remain distinct from an empty list.
 */
export default function NotionSettingsLive({ initialModel, projects }: { initialModel: NotionSettingsModel; projects: AppProject[] }) {
  const source = useMemo(() => createNotionHttpSource(), []);
  const [model, setModel] = useState(initialModel);
  const [available, setAvailable] = useState(false);
  const [apiState, setApiState] = useState<ApiState>("loading");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "ok" | "busy"; text: string } | null>(null);

  const reload = useCallback(() => source.load().then(next => {
    if (!next) { setApiState("route_missing"); setAvailable(false); return false; }
    const loaded = next as NotionSettingsModel;
    setModel(current => ({ ...loaded, connection: { ...loaded.connection, questRead: current.connection.questRead } }));
    setAvailable(true);
    setApiState("ready");
    return true;
  }), [source]);

  useEffect(() => {
    reload().catch(error => {
      setApiState(apiStateFor(error));
      setAvailable(false);
      setMessage({ tone: "error", text: describeNotionError(initialLoadErrorCode(error)) });
    });
  }, [reload]);

  const run = useCallback((task: () => Promise<unknown>, done?: string) => {
    setMessage({ tone: "busy", text: "Working… waiting for the server." });
    return task().then(() => reload()).then(() => { setMessage(done ? { tone: "ok", text: done } : null); })
      .catch(error => {
        const code = error instanceof NotionApiError ? error.code : "request_failed";
        setMessage({ tone: "error", text: code === "version_conflict" ? `${describeNotionError(code)} Reloaded the latest state.` : describeNotionError(code) });
        return reload().then(() => undefined, () => undefined);
      });
  }, [reload]);

  const actions: NotionSettingsActions = useMemo(() => {
    if (!available) return {};
    const targetVersion = (id: string) => model.targets.find(t => t.id === id)?.version ?? 0;
    const itemVersion = (id: string) => model.outbox?.items.find(i => i.id === id)?.version ?? model.conflicts.find(c => c.id === id)?.version ?? 0;
    const wired: NotionSettingsActions = {
      addTarget: (objectId, objectType) => { void run(() => source.registerTarget(objectId, objectType), "Target registered · status: unchecked (it isn’t shown as connected until a read check passes)"); },
      removeTarget: id => { void run(() => source.removeTarget(id, targetVersion(id)), "Disconnected · records kept"); },
      listItems: (id, cursor) => source.listItems(id, cursor) as ReturnType<NonNullable<NotionSettingsActions["listItems"]>>,
      linkProject: (id, input) => run(() => source.linkProject(id, { expectedVersion: targetVersion(id), ...input }), "Project link saved · the server checked the page (no values were sent to Notion)"),
      saveMapping: (id, input) => run(() => source.setMapping(id, { expectedVersion: model.editors?.[id]?.targetVersion ?? targetVersion(id), ...input }), "Mapping saved and confirmed after reloading"),
      recheckPermission: id => void run(() => source.verifyTarget(id, targetVersion(id)), "Read check done"),
      readNow: () => void run(async () => {
        for (const target of model.targets.filter(t => t.status !== "removed" && t.status !== "unverified")) await source.pull(target.id, targetVersion(target.id));
      }, "Read done · pending changes weren’t sent"),
      preview: () => {
        const ids = (model.outbox?.items ?? []).filter(i => i.state === "pending").map(i => i.id);
        if (!ids.length) { setMessage({ tone: "error", text: "Nothing waiting for manual apply to preview." }); return; }
        setMessage(null);
        source.preview(ids, Object.fromEntries(ids.map(id => [id, itemVersion(id)]))).then(result => {
          const items = result.items as Array<{ id: string; version: number; state: string }>;
          setPreview({ previewId: result.previewId, previewVersion: result.previewVersion, ids: items.filter(i => i.state === "previewed").map(i => i.id), versions: Object.fromEntries(items.map(i => [i.id, i.version])), requestKey: crypto.randomUUID() });
          return reload().then(() => setModel(current => current.outbox ? { ...current, outbox: { ...current.outbox, stage: "preview" } } : current));
        }).catch(error => setMessage({ tone: "error", text: describeNotionError(error instanceof NotionApiError ? error.code : "request_failed") }));
      },
    };
    if (preview) Object.assign(wired, {
        apply: (ids: string[]) => void run(async () => {
          const selected = ids.filter(id => preview.ids.includes(id));
          await source.apply({ previewId: preview.previewId, previewVersion: preview.previewVersion, ids: selected, expectedVersions: Object.fromEntries(selected.map(id => [id, preview.versions[id]])), requestKey: preview.requestKey });
          setPreview(null);
        }, "Apply requested · check each item’s result"),
        cancel: () => { setPreview(null); void reload(); },
    } satisfies NotionSettingsActions);
    Object.assign(wired, {
      retry: id => void run(() => source.retry(id, itemVersion(id)), "Retried · check the result"),
      verify: id => void run(() => source.retry(id, itemVersion(id)), "Re-read to confirm · nothing was resent automatically"),
      resolveConflict: (id, choice) => void run(() => source.resolve(id, itemVersion(id), choice === "later" ? "deferred" : choice), choice === "later" ? "On hold · both values unchanged" : "New change created · preview, then apply"),
    } satisfies NotionSettingsActions);
    return wired;
  }, [available, model, preview, reload, run, source]);

  return (
    <>
      <div aria-live="polite">{message && <p className={`v2-alert ${message.tone === "error" ? "v2-alert-danger" : "v2-alert-info"}`} role={message.tone === "error" ? "alert" : "status"} style={{ margin: 0 }}>{message.text}</p>}</div>
      <NotionSettingsView model={model} actions={actions} projects={projects} apiState={apiState} />
    </>
  );
}
