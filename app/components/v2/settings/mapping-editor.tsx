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
        <p className="v2-section-label">속성 매핑 편집</p>
        <p className="v2-meta" style={{ margin: 0 }}>
          {readApproved ? "이 대상의 읽기 확인을 마치면 Notion 속성과 선택지가 여기에 나타납니다." : "연결 승인 후 속성 확인 가능 · 실제 Notion 읽기가 승인되고 읽기 확인을 마쳐야 서버가 속성 목록을 가져옵니다. 임의의 속성이나 샘플 선택지는 보여 주지 않습니다."}
        </p>
      </div>
    );
  }
  return (
    <div className="v2-settings-picker">
      <p className="v2-section-label">속성 매핑 편집 <span className="v2-meta v2-num">· 대상 버전 {data.targetVersion} · 매핑 {data.mappingRevision}</span></p>
      {data.fields.map(field => <FieldEditor key={`${field.field}-${data.mappingRevision}-${data.targetVersion}`} field={field} onSave={onSave} />)}
      <p className="v2-meta" style={{ margin: 0 }}>서버가 읽은 속성만 고를 수 있습니다. 저장 후 다시 불러와 반영을 확인합니다. 저장은 쓰기 허용이 아니며, 쓰기는 서버 승인 범위에서만 열립니다.</p>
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
        {field.current?.confirmed ? <StatusBadge tone="done">저장된 매핑</StatusBadge> : field.suggested && !field.current ? <StatusBadge tone="unverified">서버 제안 · 확인 필요</StatusBadge> : <StatusBadge tone="neutral">매핑 전</StatusBadge>}
      </legend>
      {field.properties.length === 0 ? <p className="v2-meta" style={{ margin: 0 }}>이 대상에 {field.type} 형식 속성이 없습니다. 이 필드는 매핑하지 않습니다.</p> : (
        <>
          <label className="v2-label" htmlFor={fieldId}>Notion 속성 ({field.type})
            <select id={fieldId} className="v2-control" value={propertyId} disabled={saving} onChange={event => { setPropertyId(event.target.value); setOptions({}); }}>
              <option value="">선택하세요</option>
              {field.properties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          {field.field === "status" && property && (
            <div className="v2-settings-map-options" role="group" aria-label="Status 선택지 대응">
              {APP_STATUS_VALUES.map(([value, label]) => (
                <label key={value} className="v2-label">앱 &ldquo;{label}&rdquo;
                  <select className="v2-control" value={options[value] ?? ""} disabled={saving} onChange={event => setOptions(current => ({ ...current, [value]: event.target.value }))}>
                    <option value="">대응 없음(쓰기 중지)</option>
                    {property.options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                </label>
              ))}
            </div>
          )}
          {statusIncomplete && property && <p className="v2-meta" style={{ margin: 0, color: "var(--v2-unverified)" }}>대응하지 않은 상태값은 Notion에 쓰지 않습니다(그 값으로 바뀐 항목은 보류). 대응한 상태값만 쓰기 대상이 됩니다.</p>}
          <div className="v2-form-actions">
            <button type="button" className="v2-btn v2-btn-primary" onClick={save} disabled={!onSave || saving || !propertyId || !dirty || (field.field === "status" && Object.values(options).every(id => !id))}>
              {saving ? "저장 중…" : `${field.label} 매핑 저장`}
            </button>
          </div>
        </>
      )}
    </fieldset>
  );
}
