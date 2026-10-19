"use client";

import { useState, type ReactNode } from "react";
import { StatusBadge, type BadgeTone } from "../ui";
import MappingEditor, { type MappingEditorData, type SaveMapping } from "./mapping-editor";
import ProjectLinks, { type AppProject, type LinkProject, type ListItems, type ProjectLink } from "./project-links";
import { ACCESS, NOTION_BACKEND, OUTBOX_STATE, SCHEDULE_STATE, TARGET_STATUS, describeNotionError } from "@/lib/integrations/notion-settings.mjs";
import "./settings.css";

type Times = { lastAttemptAt: string | null; lastSuccessAt: string | null; confirmed?: number };
export type NotionTarget = {
  id: string; version?: number; name: string; objectType: "data_source" | "page"; appLink: string; access: keyof typeof ACCESS; status: keyof typeof TARGET_STATUS;
  read: Times; write?: Times; note?: string; error?: string;
  objectId?: string; readState?: "unverified" | "mock_verified" | "live_verified"; evidence?: string;
};
export type NotionMapping = {
  field: string; appField: string; property: string | null; propertyType: string | null; options: string; direction: "in" | "out" | "both" | "app" | "none";
  writable: boolean; writeOn: boolean; lockLabel?: string; state?: "ok" | "needs_remap";
};
export type OutboxItem = { id: string; version?: number; item: string; property: string; origin: string; before: string; after: string; state: keyof typeof OUTBOX_STATE; meta?: string };
export type NotionConflict = { id: string; version?: number; item: string; property: string; base: { value: string; at: string | null }; app: { value: string; at: string | null }; notion: { value: string; at: string | null } };
export type NotionSettingsModel = {
  source: "live" | "fixture";
  connection: { state: "not_configured" | "configured" | "read_failed"; transport?: "disabled" | "mock" | "live"; capabilities: string; capabilitiesNote: string; questRead: (Times & { failure: string | null }) | null; storeError: boolean };
  read: Times; write: Times;
  schedule: { state: keyof typeof SCHEDULE_STATE; enabled: boolean; intervalMinutes: number; lastAttemptAt: string | null; lastSuccessAt: string | null; usage: string | null; freeVerified: boolean };
  targets: NotionTarget[];
  mappings: Record<string, NotionMapping[]>;
  statusOptions: Record<string, Array<{ app: string; notion: string | null }>>;
  outbox: { stage: "list" | "preview" | "applying" | "done"; items: OutboxItem[]; repositoryVersion?: number } | null;
  conflicts: NotionConflict[];
  errors: string[];
  editors?: Record<string, MappingEditorData>;
  links?: Record<string, ProjectLink[]>;
  approval?: { readApproved: boolean; liveApproved: boolean };
};

/** Backend operations. Any missing entry renders its button disabled with "연동 준비 중". */
export type NotionSettingsActions = Partial<{
  readNow: () => void; disconnect: () => void; addTarget: (objectId: string, objectType: "data_source" | "page") => void; setAccess: (targetId: string, access: "read" | "limited_write") => void;
  toggleWrite: (targetId: string, field: string) => void; remap: (targetId: string) => void; recheckPermission: (targetId: string) => void;
  preview: () => void; apply: (itemIds: string[]) => void; cancel: () => void; retry: (itemId: string) => void; verify: (itemId: string) => void;
  resolveConflict: (conflictId: string, choice: "app" | "notion" | "later") => void; setSchedule: (enabled: boolean, intervalMinutes: number) => void;
  removeTarget: (targetId: string) => void; saveMapping: (targetId: string, input: Parameters<SaveMapping>[0]) => Promise<void>;
  linkProject: (targetId: string, input: Parameters<LinkProject>[0]) => Promise<void>;
  listItems: (targetId: string, cursor?: string | null) => ReturnType<ListItems>;
}>;

const DIRECTION: Record<NotionMapping["direction"], { label: string; tone: BadgeTone }> = {
  in: { label: "Notion → 앱", tone: "neutral" }, out: { label: "앱 → Notion", tone: "primary" }, both: { label: "사이트 기준 · 충돌 시 수동 선택", tone: "learn" }, app: { label: "앱 전용", tone: "neutral" }, none: { label: "—", tone: "neutral" },
};
const OBJECT_TYPE = { data_source: "DB", page: "페이지" } as const;


type ApiState = "loading" | "ready" | "route_missing" | "unauthenticated" | "forbidden" | "invalid_response" | "server_error" | "unavailable";
const API_STATE_COPY: Record<Exclude<ApiState, "ready">, { label: string; detail: string }> = {
  loading: { label: "연결 확인 중", detail: "Notion API와 등록 대상을 확인하고 있습니다. 확인 전에는 대상이 0개라고 표시하지 않습니다." },
  route_missing: { label: "API 경로 없음 · 404", detail: "이 시험 Worker에서 Notion 연결 API 경로를 찾지 못했습니다. 로그인 오류나 빈 대상 목록과 구분해 표시합니다." },
  unauthenticated: { label: "로그인 필요 · 401", detail: "로그인이 만료됐거나 API 인증이 없습니다. 등록 대상은 확인되지 않은 상태입니다." },
  forbidden: { label: "접근 거부 · 403", detail: "현재 로그인 사용자에게 API 접근이 거부됐습니다. 대상 목록은 확인되지 않았습니다." },
  invalid_response: { label: "API 응답 형식 오류", detail: "API 대신 HTML/로그인 화면 또는 올바르지 않은 JSON을 받았습니다. 연결 상태와 대상 수는 미확인입니다." },
  server_error: { label: "서버 오류", detail: "Notion API 서버가 오류를 반환했습니다. 대상 수를 0개로 간주하지 않았습니다." },
  unavailable: { label: "연결 상태 미확인", detail: "Notion API 응답을 확인하지 못했습니다. 대상 수를 0개로 간주하지 않았습니다." },
};

export default function NotionSettingsView({ model, actions = {}, projects = [], apiState }: { model: NotionSettingsModel; actions?: NotionSettingsActions; projects?: AppProject[]; apiState?: ApiState }) {
  const pendingId = "notion-pending-note";
  const [selectedId, setSelectedId] = useState<string | null>(model.targets[0]?.id ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [objectId, setObjectId] = useState("");
  const [objectType, setObjectType] = useState<"data_source" | "page">("data_source");
  const selected = model.targets.find(target => target.id === selectedId) ?? model.targets[0] ?? null;
  const conn = model.connection;
  const connBadge: { label: string; tone: BadgeTone } = apiState && apiState !== "ready"
    ? { label: API_STATE_COPY[apiState].label, tone: apiState === "loading" ? "neutral" : "danger" }
    : conn.transport === "mock" ? { label: "모의 연결 · 실제 Notion 아님", tone: "unverified" } : conn.transport === "disabled" ? { label: "서버 연결 설정 전", tone: "neutral" } : conn.state === "not_configured" ? { label: "미연결", tone: "neutral" } : conn.state === "read_failed" ? { label: "읽기 실패", tone: "danger" } : { label: "통합 설정됨", tone: "done" };
  const writeCount = model.targets.filter(target => target.access === "limited_write").length;
  const pending = (fn?: unknown) => (fn ? {} : { disabled: true, "aria-describedby": pendingId });

  return (
    <div className="v2-settings">
      <p id={pendingId} className="v2-meta v2-settings-pending" role="note">
        {apiState && apiState !== "ready"
          ? <><StatusBadge tone={apiState === "loading" ? "neutral" : "danger"}>{API_STATE_COPY[apiState].label}</StatusBadge> {API_STATE_COPY[apiState].detail}</>
          : <><StatusBadge tone="unverified">{!Object.keys(actions).length ? NOTION_BACKEND.pendingLabel : model.approval && !model.approval.readApproved ? "서버 연결 설정 전" : "일부 동작 제한"}</StatusBadge> {!Object.keys(actions).length ? NOTION_BACKEND.reason : model.approval && !model.approval.readApproved ? "서버 연결 설정 전입니다. 대상 등록·목록·해제·기록 조회는 지금 사용할 수 있고, 읽기 확인·속성 조회·매핑 저장·적용은 승인 후 열립니다. 연결 전체 해제·권한 전환·정기 읽기는 계약에 없어 비활성입니다." : "비활성 버튼은 계약에 없는 동작이거나 서버 승인 범위(권한·쓰기 허용 속성·정기 읽기) 밖입니다."}</>}
      </p>
      {model.errors.map(code => <p key={code} className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>{describeNotionError(code)}</p>)}

      {/* 1. Notion 연결 */}
      <section className="v2-panel" aria-labelledby="notion-h">
        <div className="v2-settings-card-head">
          <span className="v2-settings-logo" aria-hidden="true">N</span>
          <h2 id="notion-h" className="v2-h2">Notion</h2>
          <StatusBadge tone={connBadge.tone}>{connBadge.label}</StatusBadge>
        </div>
        <p className="v2-text" style={{ fontSize: 14 }}>
          {apiState && apiState !== "ready" ? API_STATE_COPY[apiState].detail
            : conn.transport === "disabled" ? "로컬 연결 API는 사용할 수 있지만 서버의 실제 Notion 연결은 승인 전입니다. 대상 등록과 기록 조회만 하고 Notion을 읽거나 쓰지 않습니다."
            : conn.transport === "mock" ? "모의 연결입니다. 실제 Notion이 아니며, 모의 결과를 실제 성공으로 표시하지 않습니다."
            : conn.state === "not_configured" ? "Notion 연결이 없습니다. 아무것도 읽거나 쓰지 않습니다. 아래 안내대로 Notion에서 공유한 뒤 대상을 고르세요."
            : conn.state === "read_failed" ? "최근 읽기에 실패했습니다. 마지막 저장본을 보여 주며, 보낼 변경은 보내지 않고 보관합니다."
              : "대상별 실제 상태는 마지막 조회·쓰기 결과로만 표시합니다. 성공 기록이 없으면 “확인 전”입니다."}
        </p>
        {conn.storeError && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>읽기 기록을 불러오지 못했습니다. 저장된 기록은 그대로 있습니다.</p>}
        <dl className="v2-settings-facts">
          <div><dt>통합 기능</dt><dd>{conn.capabilities}</dd>{conn.capabilitiesNote && <dd className="v2-meta">{conn.capabilitiesNote}</dd>}</div>
          <div><dt>연결 대상</dt><dd className="v2-num">{apiState && apiState !== "ready" ? "확인 불가" : `${model.targets.length}개 · 쓰기 요청 ${writeCount}개`}</dd></div>
          <div><dt>읽기</dt><dd className="v2-meta"><TimePair times={model.read} /></dd></div>
          <div><dt>쓰기</dt><dd className="v2-meta"><TimePair times={model.write} /></dd></div>
        </dl>
        {conn.questRead && <p className="v2-meta" style={{ margin: 0 }}>기존 Quest 읽기(홈 표시용) · 마지막 시도 {formatTime(conn.questRead.lastAttemptAt)} · 마지막 성공 {formatTime(conn.questRead.lastSuccessAt)}{conn.questRead.failure ? ` · 최근 결과 ${conn.questRead.failure}` : ""}</p>}
        <div className="v2-form-actions">
          <details className="v2-details v2-settings-guide">
            <summary>Notion 연결 준비 안내</summary>
            <ol className="v2-meta">
              <li>Notion 개발자 포털에서 Sites가 쓰는 기존 연결을 엽니다. 새 연결은 만들지 않습니다.</li>
              <li>기능: &ldquo;내용 읽기&rdquo;는 유지합니다. 쓰기를 승인할 때만 &ldquo;내용 수정&rdquo;을 켭니다.</li>
              <li>연결할 DB·페이지에서 ••• → 연결 → 이 연결 추가. 페이지에 추가하면 하위 페이지까지 접근됩니다.</li>
              <li>ID는 채팅·문서에 붙이지 않고 앱 설정으로만 넘깁니다.</li>
            </ol>
          </details>
          <button type="button" className="v2-btn" onClick={actions.readNow} {...(actions.readNow && model.approval && !model.approval.readApproved ? { disabled: true, "aria-describedby": pendingId } : pending(actions.readNow))}>지금 읽어 오기</button>
          <button type="button" className="v2-btn v2-btn-danger-text" onClick={actions.disconnect} {...pending(actions.disconnect)}>연결 해제…</button>
        </div>
        <p className="v2-meta" style={{ margin: 0 }}>하지 않는 일: 페이지·데이터베이스 삭제, 휴지통 이동, 본문 전체 덮어쓰기, 새 데이터베이스 생성. 쓰기는 사용자가 확인한 대상과 속성에만 합니다.</p>
      </section>

      {/* 2. 정기 읽기 */}
      <section className="v2-panel" aria-labelledby="schedule-h">
        <div className="v2-settings-card-head">
          <h2 id="schedule-h" className="v2-h2">정기 읽기</h2>
          {!model.schedule.freeVerified && <StatusBadge tone="unverified">무료 가능성 미확인</StatusBadge>}
          <StatusBadge tone={SCHEDULE_STATE[model.schedule.state].tone as BadgeTone}>{SCHEDULE_STATE[model.schedule.state].label}</StatusBadge>
          <label className="v2-settings-switch">
            <input type="checkbox" role="switch" checked={model.schedule.enabled} onChange={() => actions.setSchedule?.(!model.schedule.enabled, model.schedule.intervalMinutes)} {...pending(actions.setSchedule)} />
            <span>{model.schedule.enabled ? "켜짐" : "꺼짐 (기본)"}</span>
          </label>
        </div>
        <p className="v2-text" style={{ fontSize: 14 }}>맥북과 브라우저가 꺼져 있어도 서버가 Notion을 읽어 오는 기능입니다. <strong>읽기만 합니다.</strong> &ldquo;보낼 변경&rdquo;은 사용자가 적용할 때만 보냅니다. 서버 예약 실행과 무료 한도는 아직 검증 전이며, 무료로 안 되면 켜지 않습니다.</p>
        <dl className="v2-settings-facts">
          <div><dt><label htmlFor="schedule-interval">간격</label></dt><dd>
            <select id="schedule-interval" className="v2-control" value={model.schedule.intervalMinutes} onChange={event => actions.setSchedule?.(model.schedule.enabled, Number(event.target.value))} {...pending(actions.setSchedule)}>
              <option value={15}>15분 (기본 후보)</option><option value={30}>30분</option><option value={60}>60분</option>
            </select></dd></div>
          <div><dt>상태</dt><dd>{SCHEDULE_STATE[model.schedule.state].label}</dd><dd className="v2-meta">읽기만, 보낼 변경 미전송</dd></div>
          <div><dt>정기 읽기</dt><dd className="v2-meta"><TimePair times={model.schedule} /></dd></div>
          <div><dt>오늘 무료 한도 사용(UTC)</dt><dd>{model.schedule.usage ?? "기록 없음"}</dd><dd className="v2-meta">50% 간격 2배 · 70% 60분 · 85% 일시 중지</dd></div>
        </dl>
      </section>

      {/* 3. 연결 대상 */}
      <section className="v2-panel" aria-labelledby="targets-h">
        <div className="v2-settings-card-head">
          <h2 id="targets-h" className="v2-h2">연결 대상</h2>
          <span className="v2-meta">사용자가 고르고 Notion에서 공유한 데이터베이스·페이지만 읽습니다.</span>
          <button type="button" className="v2-btn v2-settings-head-action" aria-expanded={pickerOpen} aria-controls="target-picker" onClick={() => setPickerOpen(open => !open)}>+ 대상 추가</button>
        </div>
        {pickerOpen && (
          <form id="target-picker" className="v2-settings-picker" onSubmit={event => { event.preventDefault(); if (actions.addTarget && objectId.trim()) actions.addTarget(objectId.trim(), objectType); }}>
            <p className="v2-section-label">연결 대상 등록 · 이 연결에 공유된 데이터베이스·페이지</p>
            <div className="v2-settings-register">
              <label className="v2-label">대상 ID (Notion data source 또는 페이지 ID)
                <input className="v2-control" value={objectId} onChange={event => setObjectId(event.target.value)} placeholder="예: 0f1e2d3c-…" autoComplete="off" spellCheck={false} maxLength={64} {...pending(actions.addTarget)} />
              </label>
              <label className="v2-label">종류
                <select className="v2-control" value={objectType} onChange={event => setObjectType(event.target.value as "data_source" | "page")} {...pending(actions.addTarget)}><option value="data_source">데이터베이스(data source)</option><option value="page">페이지 (읽기만)</option></select>
              </label>
              <button type="submit" className="v2-btn v2-btn-primary" {...pending(actions.addTarget)}>등록</button>
            </div>
            <p className="v2-meta" style={{ margin: 0 }}>등록만으로는 연결 상태를 표시하지 않습니다. 읽기 확인이 성공해야 &ldquo;읽기 성공&rdquo;이 됩니다. Notion에서 대상 ••• → 연결 → 이 연결 추가로 먼저 공유해야 합니다. DB 설정 → Manage data sources → Copy data source ID로 ID를 복사합니다. 앱은 Notion 공유·권한을 바꾸지 않습니다.</p>
          </form>
        )}
        {apiState && apiState !== "ready" ? <p className="v2-empty">Notion 연결 대상 목록을 불러오지 못했습니다. API 상태가 확인될 때까지 빈 목록으로 판단하지 않습니다.</p> : model.targets.length === 0 ? <p className="v2-empty">등록된 연결 대상이 없습니다. {actions.addTarget ? "\u201c+ 대상 추가\u201d로 Notion에서 공유한 데이터베이스·페이지를 등록하세요." : `대상 등록은 ${NOTION_BACKEND.pendingLabel}입니다.`}</p> : (
          <div className="v2-settings-table" role="table" aria-label="연결 대상">
            <div className="v2-settings-tr v2-settings-th" role="row"><span role="columnheader">대상</span><span role="columnheader">종류</span><span role="columnheader">연결 위치</span><span role="columnheader">권한</span><span role="columnheader">상태</span><span role="columnheader">마지막 시도 · 마지막 성공</span></div>
            {model.targets.map(target => {
              const status = TARGET_STATUS[target.status];
              const isSelected = selected?.id === target.id;
              return (
                <div key={target.id} role="row" className="v2-settings-tr" data-selected={isSelected || undefined}>
                  <span role="cell"><button type="button" className="v2-settings-link" aria-pressed={isSelected} onClick={() => setSelectedId(target.id)}>{target.name}</button></span>
                  <span role="cell" className="v2-meta"><span className="v2-settings-cell-label">종류 </span>{OBJECT_TYPE[target.objectType]}</span>
                  <span role="cell" className="v2-meta"><span className="v2-settings-cell-label">연결 위치 </span>{target.appLink}</span>
                  <span role="cell"><StatusBadge tone={ACCESS[target.access].tone as BadgeTone}>{ACCESS[target.access].label}</StatusBadge></span>
                  <span role="cell"><StatusBadge tone={status.tone as BadgeTone}>{status.label}</StatusBadge></span>
                  <span role="cell" className="v2-meta v2-num">읽기 <TimePair times={target.read} compact />{target.write && <> · 쓰기 <TimePair times={target.write} compact /></>}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. 권한과 속성 매핑 */}
      {selected && <TargetDetail key={selected.id} target={selected} mappings={model.mappings[selected.id] ?? []} statusOptions={model.statusOptions[selected.id] ?? []} editor={model.editors?.[selected.id]} readApproved={model.approval?.readApproved ?? false} live={model.source === "live" && Boolean(model.approval)} actions={actions} pending={pending}
        links={model.links?.[selected.id]} linkedProjectIds={new Set(Object.values(model.links ?? {}).flat().map(link => link.projectId))} projects={projects} approval={model.approval} />}

      <div className="v2-settings-grid">
        {/* 5. 보낼 변경 */}
        <section className="v2-panel" aria-labelledby="outbox-h">
          <OutboxPanel outbox={model.outbox} actions={actions} pending={pending} />
        </section>
        {/* 6. 충돌 */}
        <section className="v2-panel" aria-labelledby="conflict-h" data-tone={model.conflicts.length ? "conflict" : undefined}>
          <div className="v2-settings-card-head">
            <h2 id="conflict-h" className="v2-h2">동기화 충돌</h2>
            {model.conflicts.length > 0 && <StatusBadge tone="deadline">선택 필요 {model.conflicts.length}</StatusBadge>}
          </div>
          {model.conflicts.length === 0 ? <p className="v2-empty">{model.outbox ? "충돌이 없습니다." : `충돌 비교는 ${NOTION_BACKEND.pendingLabel}입니다.`}</p> : model.conflicts.map(conflict => (
            <div key={conflict.id} className="v2-settings-conflict">
              <p className="v2-text" style={{ fontWeight: 700 }}>{conflict.item} · {conflict.property}</p>
              <p className="v2-meta" style={{ margin: 0 }}>마지막 확인 이후 양쪽에서 바뀌었습니다. 자동으로 덮어쓰지 않습니다.</p>
              <dl className="v2-settings-compare">
                <div><dt>기준 값 {formatTime(conflict.base.at)}</dt><dd>{conflict.base.value}</dd></div>
                <div><dt>앱 값 {formatTime(conflict.app.at)}</dt><dd><strong>{conflict.app.value}</strong> · 앱에서 변경</dd></div>
                <div><dt>Notion 값 {formatTime(conflict.notion.at)}</dt><dd><strong>{conflict.notion.value}</strong> · Notion에서 변경</dd></div>
              </dl>
              <div className="v2-settings-choices">
                <button type="button" className="v2-btn" onClick={() => actions.resolveConflict?.(conflict.id, "app")} {...pending(actions.resolveConflict)}>앱 값을 Notion에 보내기 (미리보기 거침)</button>
                <button type="button" className="v2-btn" onClick={() => actions.resolveConflict?.(conflict.id, "notion")} {...pending(actions.resolveConflict)}>Notion 값을 앱에 가져오기</button>
                <button type="button" className="v2-btn" onClick={() => actions.resolveConflict?.(conflict.id, "later")} {...pending(actions.resolveConflict)}>나중에 결정 (양쪽 그대로)</button>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

function TargetDetail({ target, mappings, statusOptions, editor, readApproved, live, actions, pending, links, linkedProjectIds, projects, approval }: { target: NotionTarget; mappings: NotionMapping[]; statusOptions: Array<{ app: string; notion: string | null }>; editor?: MappingEditorData; readApproved: boolean; live: boolean; actions: NotionSettingsActions; pending: (fn?: unknown) => object; links?: ProjectLink[]; linkedProjectIds: Set<string>; projects: AppProject[]; approval?: { readApproved: boolean } }) {
  const remapRows = mappings.filter(mapping => mapping.state === "needs_remap");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const removed = target.status === "removed";
  const approvalGate = (fn?: unknown) => (fn && !readApproved ? { disabled: true, "aria-describedby": `approval-${target.id}` } : pending(fn));
  return (
    <section className="v2-panel" aria-labelledby="mapping-h">
      <div className="v2-settings-card-head">
        <h2 id="mapping-h" className="v2-h2">{target.name} · 권한과 속성 매핑</h2>
        <div className="v2-settings-seg v2-settings-head-action" role="group" aria-label="권한">
          {(["read", "limited_write"] as const).map(access => (
            <button key={access} type="button" aria-pressed={target.access === access} onClick={() => actions.setAccess?.(target.id, access)} {...pending(actions.setAccess)}>{ACCESS[access].label}</button>
          ))}
        </div>
      </div>
      {target.note && <p className="v2-meta" style={{ margin: 0 }}>{target.note}</p>}
      {live && (
        <>
          <dl className="v2-settings-facts">
            <div><dt>대상 ID</dt><dd className="v2-num" style={{ fontWeight: 400, fontSize: 13 }}>{target.objectId}</dd></div>
            <div><dt>종류</dt><dd>{target.objectType === "data_source" ? "데이터베이스(data source)" : "페이지 · 읽기만"}</dd></div>
            <div><dt>읽기 확인</dt><dd>{target.readState === "live_verified" ? "실제 읽기로 확인" : target.readState === "mock_verified" ? "모의 읽기 · 실제 아님" : "확인 전"}</dd></div>
            <div><dt>근거</dt><dd>{target.evidence === "notion_remote" ? "Notion 서버" : target.evidence === "local_fixture" ? "로컬 모의 기록" : "확인된 기록 없음"}</dd></div>
          </dl>
          <div className="v2-form-actions">
            <button type="button" className="v2-btn" onClick={() => actions.recheckPermission?.(target.id)} {...(removed ? { disabled: true } : approvalGate(actions.recheckPermission))}>읽기 확인</button>
            {!removed && !confirmRemove && <button type="button" className="v2-btn v2-btn-danger-text" onClick={() => setConfirmRemove(true)} {...pending(actions.removeTarget)}>이 대상 연결 해제…</button>}
          </div>
          {!readApproved && !removed && <p id={`approval-${target.id}`} className="v2-meta" style={{ margin: 0 }}>읽기 확인은 실제 연결 승인 후 가능합니다(서버 응답: 승인 전). 승인 전 상태는 오류가 아닙니다.</p>}
          {confirmRemove && (
            <div className="v2-alert v2-alert-info" role="alertdialog" aria-labelledby={`rm-${target.id}`}>
              <strong id={`rm-${target.id}`}>이 대상의 연결을 해제할까요?</strong> 앱은 이 대상을 더 읽거나 쓰지 않습니다. 가져온 기록·매핑·쓰기 기록은 지우지 않고 보존하며, Notion의 공유·권한은 바꾸지 않습니다. 다시 쓰려면 새로 등록해야 합니다.
              <div className="v2-settings-choices">
                <button type="button" className="v2-btn" autoFocus onClick={() => setConfirmRemove(false)}>취소</button>
                <button type="button" className="v2-btn v2-btn-danger" onClick={() => { setConfirmRemove(false); actions.removeTarget?.(target.id); }}>연결 해제</button>
              </div>
            </div>
          )}
        </>
      )}
      {target.access === "unverified" && <p className="v2-alert v2-alert-info" style={{ margin: 0 }}><strong>권한 미확인</strong> · 첫 조회가 성공하기 전에는 다른 화면에 출처로 표시하지 않습니다.</p>}
      {target.status === "permission_error" && (
        <div className="v2-alert v2-alert-danger" role="alert">
          <strong>권한 부족</strong> · {target.error ?? describeNotionError("permission_error")}
          <div className="v2-settings-choices"><button type="button" className="v2-btn" onClick={() => actions.recheckPermission?.(target.id)} {...pending(actions.recheckPermission)}>권한 다시 확인</button><button type="button" className="v2-btn" onClick={() => actions.setAccess?.(target.id, "read")} {...pending(actions.setAccess)}>읽기 전용으로 낮추기</button></div>
        </div>
      )}
      {target.status === "read_failed" && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}><strong>읽기 실패</strong> · {target.error ?? describeNotionError("temporary_error")}</p>}
      {remapRows.length > 0 && (
        <div className="v2-alert v2-alert-info" role="alert">
          <strong>속성 매핑 필요</strong> · {remapRows.map(row => row.property).join(", ")} — {describeNotionError("needs_remap")}
          <div className="v2-settings-choices"><button type="button" className="v2-btn" onClick={() => actions.remap?.(target.id)} {...pending(actions.remap)}>선택지 다시 대응</button></div>
        </div>
      )}
      {mappings.length === 0 ? <p className="v2-empty">속성 목록은 대상의 구조를 읽은 뒤 표시합니다. 이름·형식을 추정해 채우지 않습니다.</p> : (
        <div className="v2-settings-table v2-settings-map" role="table" aria-label={`${target.name} 속성 매핑`}>
          <div className="v2-settings-tr v2-settings-th" role="row"><span role="columnheader">앱 필드</span><span role="columnheader">Notion 속성 (형식)</span><span role="columnheader">선택지 대응</span><span role="columnheader">방향</span><span role="columnheader">쓰기</span></div>
          {mappings.map(mapping => {
            const on = mapping.writable && mapping.writeOn && target.access === "limited_write";
            const lock = target.access !== "limited_write" && mapping.writable ? "읽기 전용 대상" : mapping.lockLabel ?? "쓰지 않음";
            return (
              <div key={mapping.field} role="row" className="v2-settings-tr" data-warn={mapping.state === "needs_remap" || undefined}>
                <span role="cell" className="v2-text" style={{ fontWeight: 700, fontSize: 14 }}>{mapping.appField}</span>
                <span role="cell" className="v2-meta">{mapping.property ?? "대응 속성 없음"}{mapping.propertyType && ` (${mapping.propertyType})`}</span>
                <span role="cell" className="v2-meta"><span className="v2-settings-cell-label">선택지 </span>{mapping.options}</span>
                <span role="cell"><StatusBadge tone={DIRECTION[mapping.direction].tone}>{DIRECTION[mapping.direction].label}</StatusBadge></span>
                <span role="cell">{mapping.writable && target.access === "limited_write" && mapping.state !== "needs_remap"
                  ? <button type="button" className="v2-chip" aria-pressed={on} onClick={() => actions.toggleWrite?.(target.id, mapping.field)} {...pending(actions.toggleWrite)}>{on ? "쓰기 허용" : "쓰기 꺼짐"}</button>
                  : <span className="v2-meta">{mapping.state === "needs_remap" ? "쓰기 중지 · 재매핑" : lock}</span>}</span>
              </div>
            );
          })}
        </div>
      )}
      {statusOptions.length > 0 && (
        <div className="v2-settings-picker">
          <p className="v2-section-label">Status 선택지 대응</p>
          <ul className="v2-settings-options">{statusOptions.map(option => <li key={option.app}>앱 &ldquo;{option.app}&rdquo; ↔ {option.notion ? <strong>{option.notion}</strong> : <span style={{ color: "var(--v2-unverified)" }}>확인 필요</span>}</li>)}</ul>
          <p className="v2-meta" style={{ margin: 0 }}>사용자가 확인해 대응한 선택지만 쓰기에 사용합니다. 대응 없는 상태값은 쓰지 않으며, 선택지를 추정해 확정하지 않습니다.</p>
        </div>
      )}
      {live && !removed && <MappingEditor data={editor} readApproved={readApproved} onSave={actions.saveMapping ? input => actions.saveMapping!(target.id, input) : undefined} />}
      {live && !removed && <ProjectLinks target={target} links={links} linkedProjectIds={linkedProjectIds} projects={projects} approval={approval} mappingCount={editor?.fields.filter(f => f.current?.confirmed).length ?? 0} onLink={actions.linkProject ? input => actions.linkProject!(target.id, input) : undefined} listItems={actions.listItems ? cursor => actions.listItems!(target.id, cursor) : undefined} />}
    </section>
  );
}

function OutboxPanel({ outbox, actions, pending }: { outbox: NotionSettingsModel["outbox"]; actions: NotionSettingsActions; pending: (fn?: unknown) => object }) {
  const head = (badge?: ReactNode) => <div className="v2-settings-card-head"><h2 id="outbox-h" className="v2-h2">Notion에 보낼 변경</h2>{badge}</div>;
  if (!outbox) return <>{head()}<p className="v2-meta" style={{ margin: 0 }}>앱에서 바꾼 값은 바로 보내지 않고 여기 모입니다(수동 적용). 미리보기에서 Notion 현재 값을 다시 읽고, 적용 직전에도 한 번 더 확인합니다.</p><p className="v2-empty">보낼 변경 목록은 {NOTION_BACKEND.pendingLabel}입니다.</p></>;
  const counts = outbox.items.reduce<Record<string, number>>((acc, item) => ({ ...acc, [item.state]: (acc[item.state] ?? 0) + 1 }), {});
  const applicable = outbox.items.filter(item => item.state === "previewed").map(item => item.id);
  const failed = (counts.retry_wait ?? 0) + (counts.unknown ?? 0) + (counts.held ?? 0);
  const badge = outbox.stage === "list" ? <StatusBadge tone="neutral">수동 적용 대기 {counts.pending ?? 0}</StatusBadge>
    : outbox.stage === "preview" ? <StatusBadge tone="learn">미리보기</StatusBadge>
      : outbox.stage === "applying" ? <StatusBadge tone="learn">적용 중</StatusBadge>
        : failed > 0 ? <StatusBadge tone="danger">부분 실패</StatusBadge> : <StatusBadge tone="done">완료</StatusBadge>;
  return (
    <>
      {head(badge)}
      <p className="v2-meta" style={{ margin: 0 }}>앱에서 바꾼 값은 바로 보내지 않고 여기 모입니다(수동 적용). 미리보기에서 Notion 현재 값을 다시 읽고, 적용 직전에도 한 번 더 확인합니다.</p>
      {outbox.items.length === 0 ? <p className="v2-empty">보낼 변경이 없습니다.</p> : (
        <ul className="v2-settings-list">
          {outbox.items.map(item => {
            const state = OUTBOX_STATE[item.state];
            return (
              <li key={item.id} className="v2-settings-outbox" aria-busy={item.state === "applying" || item.state === "verifying" || undefined}>
                <div><p className="v2-text" style={{ fontWeight: 700, fontSize: 14 }}>{item.item}</p><p className="v2-meta" style={{ margin: 0 }}>{item.property} · {item.origin}</p></div>
                <dl className="v2-settings-compare v2-settings-compare-2">
                  <div><dt>{outbox.stage === "list" ? "기존 값(마지막 확인)" : "Notion 현재 값"}</dt><dd>{item.before}</dd></div>
                  <div><dt>변경 값</dt><dd><strong>{item.after}</strong></dd></div>
                </dl>
                <div className="v2-settings-outbox-state">
                  <StatusBadge tone={state.tone as BadgeTone}>{state.label}</StatusBadge>
                  <span className="v2-meta">{item.meta ?? state.detail}</span>
                  {item.state === "retry_wait" && <button type="button" className="v2-btn" onClick={() => actions.retry?.(item.id)} {...pending(actions.retry)}>지금 다시 시도</button>}
                  {item.state === "unknown" && <button type="button" className="v2-btn" onClick={() => actions.verify?.(item.id)} {...pending(actions.verify)}>다시 읽어 확인</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {outbox.stage === "done" && <p className="v2-meta v2-num" role="status" style={{ margin: 0 }}>{summarize(counts)}</p>}
      <div className="v2-form-actions">
        <button type="button" className="v2-btn v2-btn-primary" onClick={actions.preview} {...pending(actions.preview)}>변경 미리보기</button>
        <button type="button" className="v2-btn v2-btn-primary" onClick={() => actions.apply?.(applicable)} {...(applicable.length === 0 ? { disabled: true } : pending(actions.apply))}>{applicable.length}개 적용</button>
        <button type="button" className="v2-btn" onClick={actions.cancel} {...pending(actions.cancel)}>취소</button>
      </div>
    </>
  );
}

function summarize(counts: Record<string, number>) {
  const parts = Object.entries(counts).filter(([, count]) => count > 0).map(([state, count]) => `${OUTBOX_STATE[state as keyof typeof OUTBOX_STATE].label} ${count}`);
  return parts.join(" · ");
}

function TimePair({ times, compact = false }: { times: Times; compact?: boolean }) {
  if (times.confirmed && !times.lastAttemptAt && !times.lastSuccessAt) return <>재조회로 확인한 적용 {times.confirmed}건{compact ? "" : <><br />시각 기록 없음</>}</>;
  if (compact) return <>{formatTime(times.lastAttemptAt)} / {formatTime(times.lastSuccessAt)}</>;
  return <>마지막 시도 {formatTime(times.lastAttemptAt)}<br />마지막 성공 {formatTime(times.lastSuccessAt)}</>;
}

export function formatTime(value: string | null) {
  if (!value) return "없음";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "확인 필요";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(parsed);
}
