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
    setMessage({ tone: "busy", text: "처리 중… 서버 응답을 기다립니다." });
    return task().then(() => reload()).then(() => { setMessage(done ? { tone: "ok", text: done } : null); })
      .catch(error => {
        const code = error instanceof NotionApiError ? error.code : "request_failed";
        setMessage({ tone: "error", text: code === "version_conflict" ? `${describeNotionError(code)} 최신 상태를 다시 불러왔습니다.` : describeNotionError(code) });
        return reload().then(() => undefined, () => undefined);
      });
  }, [reload]);

  const actions: NotionSettingsActions = useMemo(() => {
    if (!available) return {};
    const targetVersion = (id: string) => model.targets.find(t => t.id === id)?.version ?? 0;
    const itemVersion = (id: string) => model.outbox?.items.find(i => i.id === id)?.version ?? model.conflicts.find(c => c.id === id)?.version ?? 0;
    const wired: NotionSettingsActions = {
      addTarget: (objectId, objectType) => { void run(() => source.registerTarget(objectId, objectType), "대상을 등록했습니다 · 상태: 확인 전(읽기 확인 전에는 연결됨으로 표시하지 않습니다)"); },
      removeTarget: id => { void run(() => source.removeTarget(id, targetVersion(id)), "연결을 해제했습니다 · 기록은 보존했습니다"); },
      listItems: (id, cursor) => source.listItems(id, cursor) as ReturnType<NonNullable<NotionSettingsActions["listItems"]>>,
      linkProject: (id, input) => run(() => source.linkProject(id, { expectedVersion: targetVersion(id), ...input }), "프로젝트 연결을 저장했습니다 · 서버가 페이지를 확인했습니다(Notion 값 전송은 하지 않았습니다)"),
      saveMapping: (id, input) => run(() => source.setMapping(id, { expectedVersion: model.editors?.[id]?.targetVersion ?? targetVersion(id), ...input }), "매핑을 저장하고 다시 불러와 반영을 확인했습니다"),
      recheckPermission: id => void run(() => source.verifyTarget(id, targetVersion(id)), "읽기 확인을 마쳤습니다"),
      readNow: () => void run(async () => {
        for (const target of model.targets.filter(t => t.status !== "removed" && t.status !== "unverified")) await source.pull(target.id, targetVersion(target.id));
      }, "읽기를 마쳤습니다 · 보낼 변경은 보내지 않았습니다"),
      preview: () => {
        const ids = (model.outbox?.items ?? []).filter(i => i.state === "pending").map(i => i.id);
        if (!ids.length) { setMessage({ tone: "error", text: "미리볼 수동 적용 대기 항목이 없습니다." }); return; }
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
        }, "적용 요청을 마쳤습니다 · 항목별 결과를 확인하세요"),
        cancel: () => { setPreview(null); void reload(); },
    } satisfies NotionSettingsActions);
    Object.assign(wired, {
      retry: id => void run(() => source.retry(id, itemVersion(id)), "다시 시도했습니다 · 결과를 확인하세요"),
      verify: id => void run(() => source.retry(id, itemVersion(id)), "다시 읽어 확인했습니다 · 자동으로 다시 보내지 않았습니다"),
      resolveConflict: (id, choice) => void run(() => source.resolve(id, itemVersion(id), choice === "later" ? "deferred" : choice), choice === "later" ? "보류했습니다 · 양쪽 값 그대로" : "새 변경을 만들었습니다 · 미리보기 후 적용하세요"),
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
