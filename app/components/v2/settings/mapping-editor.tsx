"use client";

import { useState } from "react";
import { StatusBadge } from "../ui";
import { APP_STATUS_VALUES } from "@/lib/integrations/notion-settings.mjs";

type Option = { id: string; name: string };
type EditorField = {
  field: "status" | "next_action" | "planned_on"; label: string; type: string;
  properties: Array<{ id: string; name: string; options: Option[] }>;
  current: { propertyId: string; options: Record<string, string>; confirmed: boolean } | null;
  suggested: { propertyId: string; options: Record<string, string> } | null;
};
export type MappingEditorData = { targetVersion: number; mappingRevision: number; catalogEmpty: boolean; fields: EditorField[] };
export type SaveMapping = (input: { field: string; propertyId: string; options?: Record<string, string> }) => Promise<void>;

/**
 * 속성·Status 선택지 매핑 편집 (notion-app-api.md PUT /targets/:id/mappings). Choices come only from the server catalog
 * read by an approved verify; nothing is invented. Server suggestions are prefilled as unconfirmed drafts.
 */
export default function MappingEditor({ data, readApproved, onSave }: { data: MappingEditorData | undefined; readApproved: boolean; onSave?: SaveMapping }) {
  if (!data || data.catalogEmpty) {
    return (
      <div className="v2-settings-picker" role="note">
        <p className="v2-section-label">Edit property mapping</p>
        <p className="v2-meta" style={{ margin: 0 }}>
          {readApproved ? "Once this target passes a read check, its Notion properties and options appear here." : "Properties after approval · the server fetches properties only once real Notion reads are approved and a read check passes. No made-up properties or sample options are shown."}
        </p>
      </div>
    );
  }
  return (
    <div className="v2-settings-picker">
      <p className="v2-section-label">Edit property mapping <span className="v2-meta v2-num">· target version {data.targetVersion} · mapping {data.mappingRevision}</span></p>
      {data.fields.map(field => <FieldEditor key={`${field.field}-${data.mappingRevision}-${data.targetVersion}`} field={field} onSave={onSave} />)}
      <p className="v2-meta" style={{ margin: 0 }}>Only properties the server read can be chosen. After saving, it reloads to confirm. Saving doesn’t enable writes; writes open only within the server’s approved scope.</p>
    </div>
  );
}

function FieldEditor({ field, onSave }: { field: EditorField; onSave?: SaveMapping }) {
  const initial = field.current ?? field.suggested;
  const [propertyId, setPropertyId] = useState(initial?.propertyId ?? "");
  const [options, setOptions] = useState<Record<string, string>>(initial?.options ?? {});
  const [saving, setSaving] = useState(false);
  const property = field.properties.find(p => p.id === propertyId);
  const statusIncomplete = field.field === "status" && APP_STATUS_VALUES.some(([value]) => !options[value]);
  const dirty = propertyId !== (field.current?.propertyId ?? "") || JSON.stringify(options) !== JSON.stringify(field.current?.options ?? {});
  const fieldId = `map-${field.field}`;
  const save = () => {
    if (!onSave || !propertyId) return;
    setSaving(true);
    const chosen = field.field === "status" ? Object.fromEntries(Object.entries(options).filter(([, id]) => id)) : undefined;
    onSave({ field: field.field, propertyId, ...(chosen ? { options: chosen } : {}) }).finally(() => setSaving(false));
  };
  return (
    <fieldset className="v2-settings-map-field" aria-busy={saving || undefined}>
      <legend className="v2-text" style={{ fontWeight: 700, fontSize: 14 }}>
        {field.label}{" "}
        {field.current?.confirmed ? <StatusBadge tone="done">Saved mapping</StatusBadge> : field.suggested && !field.current ? <StatusBadge tone="unverified">Server suggestion · needs review</StatusBadge> : <StatusBadge tone="neutral">Not mapped</StatusBadge>}
      </legend>
      {field.properties.length === 0 ? <p className="v2-meta" style={{ margin: 0 }}>This target has no {field.type} property of that type. This field isn’t mapped.</p> : (
        <>
          <label className="v2-label" htmlFor={fieldId}>Notion property ({field.type})
            <select id={fieldId} className="v2-control" value={propertyId} disabled={saving} onChange={event => { setPropertyId(event.target.value); setOptions({}); }}>
              <option value="">Choose</option>
              {field.properties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          {field.field === "status" && property && (
            <div className="v2-settings-map-options" role="group" aria-label="Status option mapping">
              {APP_STATUS_VALUES.map(([value, label]) => (
                <label key={value} className="v2-label">App &ldquo;{label}&rdquo;
                  <select className="v2-control" value={options[value] ?? ""} disabled={saving} onChange={event => setOptions(current => ({ ...current, [value]: event.target.value }))}>
                    <option value="">No mapping (writes paused)</option>
                    {property.options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                </label>
              ))}
            </div>
          )}
          {statusIncomplete && property && <p className="v2-meta" style={{ margin: 0, color: "var(--v2-unverified)" }}>Unmapped statuses aren’t written to Notion (items changed to them are held). Only mapped statuses are written.</p>}
          <div className="v2-form-actions">
            <button type="button" className="v2-btn v2-btn-primary" onClick={save} disabled={!onSave || saving || !propertyId || !dirty || (field.field === "status" && Object.values(options).every(id => !id))}>
              {saving ? "Saving…" : `${field.label} Save mapping`}
            </button>
          </div>
        </>
      )}
    </fieldset>
  );
}
