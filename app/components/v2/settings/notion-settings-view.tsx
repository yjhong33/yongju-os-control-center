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
  in: { label: "Notion → app", tone: "neutral" }, out: { label: "App → Notion", tone: "primary" }, both: { label: "Site is source · choose on conflict", tone: "learn" }, app: { label: "App only", tone: "neutral" }, none: { label: "—", tone: "neutral" },
};
const OBJECT_TYPE = { data_source: "DB", page: "Page" } as const;


type ApiState = "loading" | "ready" | "route_missing" | "unauthenticated" | "forbidden" | "invalid_response" | "server_error" | "unavailable";
const API_STATE_COPY: Record<Exclude<ApiState, "ready">, { label: string; detail: string }> = {
  loading: { label: "Checking connection", detail: "Checking the Notion API and registered targets. Until then the target count isn’t shown as 0." },
  route_missing: { label: "API route missing · 404", detail: "This trial Worker has no Notion connection API route. This is shown separately from sign-in errors or an empty target list." },
  unauthenticated: { label: "Sign-in needed · 401", detail: "Your session expired or the API isn’t authenticated. Registered targets are unconfirmed." },
  forbidden: { label: "Access denied · 403", detail: "API access was denied for the signed-in user. The target list is unconfirmed." },
  invalid_response: { label: "Unexpected API response", detail: "Got HTML, a sign-in page or invalid JSON instead of the API. Connection state and target count are unconfirmed." },
  server_error: { label: "Server error", detail: "The Notion API server returned an error. The target count isn’t treated as 0." },
  unavailable: { label: "Connection unconfirmed", detail: "Couldn’t confirm the Notion API response. The target count isn’t treated as 0." },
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
    : conn.transport === "mock" ? { label: "Mock · not real Notion", tone: "unverified" } : conn.transport === "disabled" ? { label: "Server not set up", tone: "neutral" } : conn.state === "not_configured" ? { label: "Not connected", tone: "neutral" } : conn.state === "read_failed" ? { label: "Read failed", tone: "danger" } : { label: "Integration set up", tone: "done" };
  const writeCount = model.targets.filter(target => target.access === "limited_write").length;
  const pending = (fn?: unknown) => (fn ? {} : { disabled: true, "aria-describedby": pendingId });

  return (
    <div className="v2-settings">
      <p id={pendingId} className="v2-meta v2-settings-pending" role="note">
        {apiState && apiState !== "ready"
          ? <><StatusBadge tone={apiState === "loading" ? "neutral" : "danger"}>{API_STATE_COPY[apiState].label}</StatusBadge> {API_STATE_COPY[apiState].detail}</>
          : <><StatusBadge tone="unverified">{!Object.keys(actions).length ? NOTION_BACKEND.pendingLabel : model.approval && !model.approval.readApproved ? "Server not set up" : "Some actions limited"}</StatusBadge> {!Object.keys(actions).length ? NOTION_BACKEND.reason : model.approval && !model.approval.readApproved ? "The server isn’t set up yet. You can register, list and remove targets and view history now; read checks, property lookup, mapping and apply open after approval. Full disconnect, permission switching and scheduled reads aren’t in the contract, so they’re disabled." : "Disabled buttons are outside the contract or the server’s approved scope (permissions, writable properties, scheduled reads)."}</>}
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
            : conn.transport === "disabled" ? "The local connection API works, but the server’s real Notion connection isn’t approved yet. Only target registration and history are available; Notion isn’t read or written."
            : conn.transport === "mock" ? "This is a mock connection, not real Notion. Mock results aren’t shown as real success."
            : conn.state === "not_configured" ? "No Notion connection. Nothing is read or written. Share from Notion as described below, then choose targets."
            : conn.state === "read_failed" ? "The last read failed. The last saved copy is shown; pending changes are kept, not sent."
              : "Each target’s state comes only from its last read or write. Without a success it shows “Unchecked”."}
        </p>
        {conn.storeError && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>Couldn’t load read history. Saved records are safe.</p>}
        <dl className="v2-settings-facts">
          <div><dt>Integration</dt><dd>{conn.capabilities}</dd>{conn.capabilitiesNote && <dd className="v2-meta">{conn.capabilitiesNote}</dd>}</div>
          <div><dt>Targets</dt><dd className="v2-num">{apiState && apiState !== "ready" ? "Unknown" : `${model.targets.length} · write requests ${writeCount}`}</dd></div>
          <div><dt>Read</dt><dd className="v2-meta"><TimePair times={model.read} /></dd></div>
          <div><dt>Write</dt><dd className="v2-meta"><TimePair times={model.write} /></dd></div>
        </dl>
        {conn.questRead && <p className="v2-meta" style={{ margin: 0 }}>Existing Quest read (for Home) · last attempt {formatTime(conn.questRead.lastAttemptAt)} · last success {formatTime(conn.questRead.lastSuccessAt)}{conn.questRead.failure ? ` · latest result ${conn.questRead.failure}` : ""}</p>}
        <div className="v2-form-actions">
          <details className="v2-details v2-settings-guide">
            <summary>Setting up the Notion connection</summary>
            <ol className="v2-meta">
              <li>Open the existing connection Sites uses in the Notion developer portal. Don’t create a new one.</li>
              <li>Capabilities: keep &ldquo;Read content&rdquo;. Turn on &ldquo;Update content&rdquo; only when approving writes.</li>
              <li>On the database or page: ••• → Connections → add this connection. Adding it to a page also covers its subpages.</li>
              <li>Pass IDs only through app settings — never paste them into chats or documents.</li>
            </ol>
          </details>
          <button type="button" className="v2-btn" onClick={actions.readNow} {...(actions.readNow && model.approval && !model.approval.readApproved ? { disabled: true, "aria-describedby": pendingId } : pending(actions.readNow))}>Read now</button>
          <button type="button" className="v2-btn v2-btn-danger-text" onClick={actions.disconnect} {...pending(actions.disconnect)}>Disconnect…</button>
        </div>
        <p className="v2-meta" style={{ margin: 0 }}>Never done: deleting pages or databases, moving to trash, overwriting whole page content, creating databases. Writes go only to targets and properties you confirmed.</p>
      </section>

      {/* 2. Scheduled read */}
      <section className="v2-panel" aria-labelledby="schedule-h">
        <div className="v2-settings-card-head">
          <h2 id="schedule-h" className="v2-h2">Scheduled read</h2>
          {!model.schedule.freeVerified && <StatusBadge tone="unverified">Free tier not confirmed</StatusBadge>}
          <StatusBadge tone={SCHEDULE_STATE[model.schedule.state].tone as BadgeTone}>{SCHEDULE_STATE[model.schedule.state].label}</StatusBadge>
          <label className="v2-settings-switch">
            <input type="checkbox" role="switch" checked={model.schedule.enabled} onChange={() => actions.setSchedule?.(!model.schedule.enabled, model.schedule.intervalMinutes)} {...pending(actions.setSchedule)} />
            <span>{model.schedule.enabled ? "On" : "Off (default)"}</span>
          </label>
        </div>
        <p className="v2-text" style={{ fontSize: 14 }}>Lets the server read Notion even when your Mac and browser are off. <strong>Read only.</strong> &ldquo;Pending changes&rdquo; are sent only when you apply them. Scheduled runs and the free quota aren’t verified yet; it stays off unless it’s free.</p>
        <dl className="v2-settings-facts">
          <div><dt><label htmlFor="schedule-interval">Interval</label></dt><dd>
            <select id="schedule-interval" className="v2-control" value={model.schedule.intervalMinutes} onChange={event => actions.setSchedule?.(model.schedule.enabled, Number(event.target.value))} {...pending(actions.setSchedule)}>
              <option value={15}>15 min (default)</option><option value={30}>30 min</option><option value={60}>60 min</option>
            </select></dd></div>
          <div><dt>Status</dt><dd>{SCHEDULE_STATE[model.schedule.state].label}</dd><dd className="v2-meta">Read only; pending changes not sent</dd></div>
          <div><dt>Scheduled read</dt><dd className="v2-meta"><TimePair times={model.schedule} /></dd></div>
          <div><dt>Free quota used today (UTC)</dt><dd>{model.schedule.usage ?? "No record"}</dd><dd className="v2-meta">50% doubles the interval · 70% 60 min · 85% pauses</dd></div>
        </dl>
      </section>

      {/* 3. Targets */}
      <section className="v2-panel" aria-labelledby="targets-h">
        <div className="v2-settings-card-head">
          <h2 id="targets-h" className="v2-h2">Targets</h2>
          <span className="v2-meta">Only databases and pages you chose and shared in Notion are read.</span>
          <button type="button" className="v2-btn v2-settings-head-action" aria-expanded={pickerOpen} aria-controls="target-picker" onClick={() => setPickerOpen(open => !open)}>+ Add target</button>
        </div>
        {pickerOpen && (
          <form id="target-picker" className="v2-settings-picker" onSubmit={event => { event.preventDefault(); if (actions.addTarget && objectId.trim()) actions.addTarget(objectId.trim(), objectType); }}>
            <p className="v2-section-label">Register a target · a database or page shared with this connection</p>
            <div className="v2-settings-register">
              <label className="v2-label">Target ID (Notion data source or page ID)
                <input className="v2-control" value={objectId} onChange={event => setObjectId(event.target.value)} placeholder="e.g. 0f1e2d3c-…" autoComplete="off" spellCheck={false} maxLength={64} {...pending(actions.addTarget)} />
              </label>
              <label className="v2-label">Type
                <select className="v2-control" value={objectType} onChange={event => setObjectType(event.target.value as "data_source" | "page")} {...pending(actions.addTarget)}><option value="data_source">Database (data source)</option><option value="page">Page (read only)</option></select>
              </label>
              <button type="submit" className="v2-btn v2-btn-primary" {...pending(actions.addTarget)}>Register</button>
            </div>
            <p className="v2-meta" style={{ margin: 0 }}>Registering alone doesn’t show a connection; it becomes &ldquo;Read OK&rdquo; only after a read check succeeds. First share it in Notion: ••• → Connections → add this connection. Copy the ID from database settings → Manage data sources → Copy data source ID. The app never changes Notion sharing or permissions.</p>
          </form>
        )}
        {apiState && apiState !== "ready" ? <p className="v2-empty">Couldn’t load Notion targets. The list isn’t treated as empty until the API state is known.</p> : model.targets.length === 0 ? <p className="v2-empty">No targets registered. {actions.addTarget ? "Use \u201c+ Add target\u201d to register a database or page shared in Notion." : `Target registration is ${NOTION_BACKEND.pendingLabel}.`}</p> : (
          <div className="v2-settings-table" role="table" aria-label="Targets">
            <div className="v2-settings-tr v2-settings-th" role="row"><span role="columnheader">Target</span><span role="columnheader">Type</span><span role="columnheader">Location</span><span role="columnheader">Permission</span><span role="columnheader">Status</span><span role="columnheader">Last attempt · last success</span></div>
            {model.targets.map(target => {
              const status = TARGET_STATUS[target.status];
              const isSelected = selected?.id === target.id;
              return (
                <div key={target.id} role="row" className="v2-settings-tr" data-selected={isSelected || undefined}>
                  <span role="cell"><button type="button" className="v2-settings-link" aria-pressed={isSelected} onClick={() => setSelectedId(target.id)}>{target.name}</button></span>
                  <span role="cell" className="v2-meta"><span className="v2-settings-cell-label">Type </span>{OBJECT_TYPE[target.objectType]}</span>
                  <span role="cell" className="v2-meta"><span className="v2-settings-cell-label">Location </span>{target.appLink}</span>
                  <span role="cell"><StatusBadge tone={ACCESS[target.access].tone as BadgeTone}>{ACCESS[target.access].label}</StatusBadge></span>
                  <span role="cell"><StatusBadge tone={status.tone as BadgeTone}>{status.label}</StatusBadge></span>
                  <span role="cell" className="v2-meta v2-num">Read <TimePair times={target.read} compact />{target.write && <> · Write <TimePair times={target.write} compact /></>}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Permission과 Property mapping */}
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
            <h2 id="conflict-h" className="v2-h2">Sync conflicts</h2>
            {model.conflicts.length > 0 && <StatusBadge tone="deadline">Choose {model.conflicts.length}</StatusBadge>}
          </div>
          {model.conflicts.length === 0 ? <p className="v2-empty">{model.outbox ? "No conflicts." : `Conflict comparison is ${NOTION_BACKEND.pendingLabel}.`}</p> : model.conflicts.map(conflict => (
            <div key={conflict.id} className="v2-settings-conflict">
              <p className="v2-text" style={{ fontWeight: 700 }}>{conflict.item} · {conflict.property}</p>
              <p className="v2-meta" style={{ margin: 0 }}>Both sides changed since the last check. Nothing is overwritten automatically.</p>
              <dl className="v2-settings-compare">
                <div><dt>Base value {formatTime(conflict.base.at)}</dt><dd>{conflict.base.value}</dd></div>
                <div><dt>App value {formatTime(conflict.app.at)}</dt><dd><strong>{conflict.app.value}</strong> · changed in app</dd></div>
                <div><dt>Notion value {formatTime(conflict.notion.at)}</dt><dd><strong>{conflict.notion.value}</strong> · changed in Notion</dd></div>
              </dl>
              <div className="v2-settings-choices">
                <button type="button" className="v2-btn" onClick={() => actions.resolveConflict?.(conflict.id, "app")} {...pending(actions.resolveConflict)}>Send app value to Notion (with preview)</button>
                <button type="button" className="v2-btn" onClick={() => actions.resolveConflict?.(conflict.id, "notion")} {...pending(actions.resolveConflict)}>Bring Notion value into the app</button>
                <button type="button" className="v2-btn" onClick={() => actions.resolveConflict?.(conflict.id, "later")} {...pending(actions.resolveConflict)}>Decide later (keep both)</button>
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
        <h2 id="mapping-h" className="v2-h2">{target.name} · permissions and property mapping</h2>
        <div className="v2-settings-seg v2-settings-head-action" role="group" aria-label="Permission">
          {(["read", "limited_write"] as const).map(access => (
            <button key={access} type="button" aria-pressed={target.access === access} onClick={() => actions.setAccess?.(target.id, access)} {...pending(actions.setAccess)}>{ACCESS[access].label}</button>
          ))}
        </div>
      </div>
      {target.note && <p className="v2-meta" style={{ margin: 0 }}>{target.note}</p>}
      {live && (
        <>
          <dl className="v2-settings-facts">
            <div><dt>Target ID</dt><dd className="v2-num" style={{ fontWeight: 400, fontSize: 13 }}>{target.objectId}</dd></div>
            <div><dt>Type</dt><dd>{target.objectType === "data_source" ? "Database (data source)" : "Page · read only"}</dd></div>
            <div><dt>Read check</dt><dd>{target.readState === "live_verified" ? "Confirmed by a real read" : target.readState === "mock_verified" ? "Mock read · not real" : "Unchecked"}</dd></div>
            <div><dt>Basis</dt><dd>{target.evidence === "notion_remote" ? "Notion server" : target.evidence === "local_fixture" ? "Local mock record" : "No confirmed record"}</dd></div>
          </dl>
          <div className="v2-form-actions">
            <button type="button" className="v2-btn" onClick={() => actions.recheckPermission?.(target.id)} {...(removed ? { disabled: true } : approvalGate(actions.recheckPermission))}>Read check</button>
            {!removed && !confirmRemove && <button type="button" className="v2-btn v2-btn-danger-text" onClick={() => setConfirmRemove(true)} {...pending(actions.removeTarget)}>Disconnect this target…</button>}
          </div>
          {!readApproved && !removed && <p id={`approval-${target.id}`} className="v2-meta" style={{ margin: 0 }}>Read checks are available after the real connection is approved (server: not approved). That isn’t an error.</p>}
          {confirmRemove && (
            <div className="v2-alert v2-alert-info" role="alertdialog" aria-labelledby={`rm-${target.id}`}>
              <strong id={`rm-${target.id}`}>Disconnect this target?</strong> The app stops reading and writing this target. Imported records, mappings and write history are kept, and Notion sharing and permissions don’t change. Register it again to use it.
              <div className="v2-settings-choices">
                <button type="button" className="v2-btn" autoFocus onClick={() => setConfirmRemove(false)}>Cancel</button>
                <button type="button" className="v2-btn v2-btn-danger" onClick={() => { setConfirmRemove(false); actions.removeTarget?.(target.id); }}>Disconnect</button>
              </div>
            </div>
          )}
        </>
      )}
      {target.access === "unverified" && <p className="v2-alert v2-alert-info" style={{ margin: 0 }}><strong>Permission unconfirmed</strong> · It isn’t shown as a source elsewhere until the first read succeeds.</p>}
      {target.status === "permission_error" && (
        <div className="v2-alert v2-alert-danger" role="alert">
          <strong>Insufficient permission</strong> · {target.error ?? describeNotionError("permission_error")}
          <div className="v2-settings-choices"><button type="button" className="v2-btn" onClick={() => actions.recheckPermission?.(target.id)} {...pending(actions.recheckPermission)}>Recheck permission</button><button type="button" className="v2-btn" onClick={() => actions.setAccess?.(target.id, "read")} {...pending(actions.setAccess)}>Downgrade to read-only</button></div>
        </div>
      )}
      {target.status === "read_failed" && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}><strong>Read failed</strong> · {target.error ?? describeNotionError("temporary_error")}</p>}
      {remapRows.length > 0 && (
        <div className="v2-alert v2-alert-info" role="alert">
          <strong>Mapping needed</strong> · {remapRows.map(row => row.property).join(", ")} — {describeNotionError("needs_remap")}
          <div className="v2-settings-choices"><button type="button" className="v2-btn" onClick={() => actions.remap?.(target.id)} {...pending(actions.remap)}>Re-map options</button></div>
        </div>
      )}
      {mappings.length === 0 ? <p className="v2-empty">Properties appear after the target’s structure is read. Names and types are never guessed.</p> : (
        <div className="v2-settings-table v2-settings-map" role="table" aria-label={`${target.name} Property mapping`}>
          <div className="v2-settings-tr v2-settings-th" role="row"><span role="columnheader">App field</span><span role="columnheader">Notion property (type)</span><span role="columnheader">Option mapping</span><span role="columnheader">Direction</span><span role="columnheader">Write</span></div>
          {mappings.map(mapping => {
            const on = mapping.writable && mapping.writeOn && target.access === "limited_write";
            const lock = target.access !== "limited_write" && mapping.writable ? "Read-only target" : mapping.lockLabel ?? "No writes";
            return (
              <div key={mapping.field} role="row" className="v2-settings-tr" data-warn={mapping.state === "needs_remap" || undefined}>
                <span role="cell" className="v2-text" style={{ fontWeight: 700, fontSize: 14 }}>{mapping.appField}</span>
                <span role="cell" className="v2-meta">{mapping.property ?? "No matching property"}{mapping.propertyType && ` (${mapping.propertyType})`}</span>
                <span role="cell" className="v2-meta"><span className="v2-settings-cell-label">Options </span>{mapping.options}</span>
                <span role="cell"><StatusBadge tone={DIRECTION[mapping.direction].tone}>{DIRECTION[mapping.direction].label}</StatusBadge></span>
                <span role="cell">{mapping.writable && target.access === "limited_write" && mapping.state !== "needs_remap"
                  ? <button type="button" className="v2-chip" aria-pressed={on} onClick={() => actions.toggleWrite?.(target.id, mapping.field)} {...pending(actions.toggleWrite)}>{on ? "Writes on" : "Writes off"}</button>
                  : <span className="v2-meta">{mapping.state === "needs_remap" ? "Writes paused · remap" : lock}</span>}</span>
              </div>
            );
          })}
        </div>
      )}
      {statusOptions.length > 0 && (
        <div className="v2-settings-picker">
          <p className="v2-section-label">Status option mapping</p>
          <ul className="v2-settings-options">{statusOptions.map(option => <li key={option.app}>App &ldquo;{option.app}&rdquo; ↔ {option.notion ? <strong>{option.notion}</strong> : <span style={{ color: "var(--v2-unverified)" }}>Needs review</span>}</li>)}</ul>
          <p className="v2-meta" style={{ margin: 0 }}>Only options you mapped are written. Unmapped statuses aren’t written, and options are never guessed.</p>
        </div>
      )}
      {live && !removed && <MappingEditor data={editor} readApproved={readApproved} onSave={actions.saveMapping ? input => actions.saveMapping!(target.id, input) : undefined} />}
      {live && !removed && <ProjectLinks target={target} links={links} linkedProjectIds={linkedProjectIds} projects={projects} approval={approval} mappingCount={editor?.fields.filter(f => f.current?.confirmed).length ?? 0} onLink={actions.linkProject ? input => actions.linkProject!(target.id, input) : undefined} listItems={actions.listItems ? cursor => actions.listItems!(target.id, cursor) : undefined} />}
    </section>
  );
}

function OutboxPanel({ outbox, actions, pending }: { outbox: NotionSettingsModel["outbox"]; actions: NotionSettingsActions; pending: (fn?: unknown) => object }) {
  const head = (badge?: ReactNode) => <div className="v2-settings-card-head"><h2 id="outbox-h" className="v2-h2">Pending changes for Notion</h2>{badge}</div>;
  if (!outbox) return <>{head()}<p className="v2-meta" style={{ margin: 0 }}>Values changed in the app wait here instead of being sent (manual apply). The preview re-reads Notion’s current value and checks again just before applying.</p><p className="v2-empty">The pending list is {NOTION_BACKEND.pendingLabel}.</p></>;
  const counts = outbox.items.reduce<Record<string, number>>((acc, item) => ({ ...acc, [item.state]: (acc[item.state] ?? 0) + 1 }), {});
  const applicable = outbox.items.filter(item => item.state === "previewed").map(item => item.id);
  const failed = (counts.retry_wait ?? 0) + (counts.unknown ?? 0) + (counts.held ?? 0);
  const badge = outbox.stage === "list" ? <StatusBadge tone="neutral">Waiting for manual apply {counts.pending ?? 0}</StatusBadge>
    : outbox.stage === "preview" ? <StatusBadge tone="learn">Preview</StatusBadge>
      : outbox.stage === "applying" ? <StatusBadge tone="learn">Applying</StatusBadge>
        : failed > 0 ? <StatusBadge tone="danger">Partly failed</StatusBadge> : <StatusBadge tone="done">Done</StatusBadge>;
  return (
    <>
      {head(badge)}
      <p className="v2-meta" style={{ margin: 0 }}>Values changed in the app wait here instead of being sent (manual apply). The preview re-reads Notion’s current value and checks again just before applying.</p>
      {outbox.items.length === 0 ? <p className="v2-empty">No pending changes.</p> : (
        <ul className="v2-settings-list">
          {outbox.items.map(item => {
            const state = OUTBOX_STATE[item.state];
            return (
              <li key={item.id} className="v2-settings-outbox" aria-busy={item.state === "applying" || item.state === "verifying" || undefined}>
                <div><p className="v2-text" style={{ fontWeight: 700, fontSize: 14 }}>{item.item}</p><p className="v2-meta" style={{ margin: 0 }}>{item.property} · {item.origin}</p></div>
                <dl className="v2-settings-compare v2-settings-compare-2">
                  <div><dt>{outbox.stage === "list" ? "Previous value (last check)" : "Current Notion value"}</dt><dd>{item.before}</dd></div>
                  <div><dt>New value</dt><dd><strong>{item.after}</strong></dd></div>
                </dl>
                <div className="v2-settings-outbox-state">
                  <StatusBadge tone={state.tone as BadgeTone}>{state.label}</StatusBadge>
                  <span className="v2-meta">{item.meta ?? state.detail}</span>
                  {item.state === "retry_wait" && <button type="button" className="v2-btn" onClick={() => actions.retry?.(item.id)} {...pending(actions.retry)}>Retry now</button>}
                  {item.state === "unknown" && <button type="button" className="v2-btn" onClick={() => actions.verify?.(item.id)} {...pending(actions.verify)}>Re-read to confirm</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {outbox.stage === "done" && <p className="v2-meta v2-num" role="status" style={{ margin: 0 }}>{summarize(counts)}</p>}
      <div className="v2-form-actions">
        <button type="button" className="v2-btn v2-btn-primary" onClick={actions.preview} {...pending(actions.preview)}>Change preview</button>
        <button type="button" className="v2-btn v2-btn-primary" onClick={() => actions.apply?.(applicable)} {...(applicable.length === 0 ? { disabled: true } : pending(actions.apply))}>{applicable.length} to apply</button>
        <button type="button" className="v2-btn" onClick={actions.cancel} {...pending(actions.cancel)}>Cancel</button>
      </div>
    </>
  );
}

function summarize(counts: Record<string, number>) {
  const parts = Object.entries(counts).filter(([, count]) => count > 0).map(([state, count]) => `${OUTBOX_STATE[state as keyof typeof OUTBOX_STATE].label} ${count}`);
  return parts.join(" · ");
}

function TimePair({ times, compact = false }: { times: Times; compact?: boolean }) {
  if (times.confirmed && !times.lastAttemptAt && !times.lastSuccessAt) return <>Applies confirmed by re-read {times.confirmed}{compact ? "" : <><br />No time recorded</>}</>;
  if (compact) return <>{formatTime(times.lastAttemptAt)} / {formatTime(times.lastSuccessAt)}</>;
  return <>Last attempt {formatTime(times.lastAttemptAt)}<br />Last success {formatTime(times.lastSuccessAt)}</>;
}

export function formatTime(value: string | null) {
  if (!value) return "None";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Needs review";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(parsed);
}
