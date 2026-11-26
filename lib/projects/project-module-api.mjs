const MODULES = new Set(["lam", "yongju-os", "patent"]);
const headers = { "Cache-Control": "private, no-store" };
const json = (value, status=200) => Response.json(value, { status, headers });

export function createProjectModuleApi({ getUser, getDb, now = () => new Date().toISOString() }) {
  return async request => {
    const user = await getUser();
    if (!user?.userId) return json({ ok:false, code:"unauthenticated" }, 401);
    const db = await getDb();
    if (!db) return json({ ok:false, code:"storage_unavailable" }, 503);
    const owner = user.userId;
    const url = new URL(request.url);
    if(!["GET","HEAD"].includes(request.method)&&(request.headers.get("origin")&&request.headers.get("origin")!==url.origin||request.headers.get("sec-fetch-site")==="cross-site"))return json({ok:false,code:"origin_rejected"},403);
    const parts = url.pathname.replace(/^\/api\/project-modules\/?/, "").split("/").filter(Boolean);
    if (request.method === "GET" && parts.length === 0) {
      try {
        const result = await db.prepare("SELECT l.project_id AS projectId,l.module_id AS module,l.version,l.updated_at AS updatedAt FROM project_module_links l JOIN life_projects p ON p.deleted_at IS NULL AND p.user_id=l.user_id AND p.id=l.project_id WHERE l.user_id=? AND p.archived_at IS NULL UNION ALL SELECT w.project_id AS projectId,w.workspace_kind AS module,w.version,w.updated_at AS updatedAt FROM project_workspace_profiles w JOIN life_projects p ON p.deleted_at IS NULL AND p.user_id=w.user_id AND p.id=w.project_id WHERE w.user_id=? AND p.archived_at IS NULL ORDER BY projectId").bind(owner,owner).all();
        return json({ ok:true, links:result.results ?? [] });
      } catch { return json({ ok:false, code:"storage_unavailable" }, 503); }
    }
    if (!parts.length || parts.length > 1) return json({ ok:false, code:"not_found" }, 404);
    let projectId;
    try { projectId = decodeURIComponent(parts[0]); } catch { return json({ ok:false, code:"invalid_contract" }, 400); }
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(projectId)) return json({ ok:false, code:"invalid_contract" }, 400);
    if (request.method !== "PUT" && request.method !== "DELETE") return json({ ok:false, code:"method_not_allowed" }, 405);
    let body={};
    try { body=await request.json(); } catch { return json({ ok:false, code:"invalid_contract" }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(k=>!(["expectedVersion","module"].includes(k)))) return json({ ok:false, code:"invalid_contract" }, 400);
    if (!(body.expectedVersion === null || Number.isSafeInteger(body.expectedVersion) && body.expectedVersion > 0)) return json({ ok:false, code:"invalid_contract" }, 400);
    if (request.method === "PUT" && !MODULES.has(body.module) || request.method === "DELETE" && body.module !== undefined) return json({ ok:false, code:"invalid_contract" }, 400);
    try {
      const project = await db.prepare("SELECT id FROM life_projects WHERE deleted_at IS NULL AND user_id=? AND id=? AND archived_at IS NULL").bind(owner, projectId).first();
      if (!project) return json({ ok:false, code:"project_not_found" }, 404);
      const priorModule = await db.prepare("SELECT module_id AS module,version,updated_at AS updatedAt FROM project_module_links WHERE user_id=? AND project_id=?").bind(owner, projectId).first();
      const priorProfile = await db.prepare("SELECT workspace_kind AS module,version,updated_at AS updatedAt FROM project_workspace_profiles WHERE user_id=? AND project_id=?").bind(owner, projectId).first();
      const prior=priorModule?{...priorModule,storage:'module'}:priorProfile?{...priorProfile,storage:'profile'}:null;
      if (body.expectedVersion === null) {
        if (prior) {
          if (request.method === "PUT" && prior.module === body.module) return json({ ok:true, link:{projectId,...prior}, unchanged:true });
          return json({ ok:false, code:"version_conflict", current:{projectId,...prior} }, 409);
        }
        if (request.method === "DELETE") return json({ ok:true, removed:false });
        const duplicate=await db.prepare("SELECT project_id FROM project_module_links WHERE user_id=? AND module_id=? UNION ALL SELECT project_id FROM project_workspace_profiles WHERE user_id=? AND workspace_kind=? LIMIT 1").bind(owner,body.module,owner,body.module).first();if(duplicate)return json({ok:false,code:"module_already_linked"},409);
        if(body.module==='patent')await db.prepare("INSERT INTO project_workspace_profiles(user_id,project_id,workspace_kind,version,updated_at) VALUES(?,?,?,1,?)").bind(owner,projectId,body.module,now()).run();
        else await db.prepare("INSERT INTO project_module_links(user_id,project_id,module_id,version,updated_at) VALUES(?,?,?,1,?)").bind(owner,projectId,body.module,now()).run();
      } else {
        if (!prior || prior.version !== body.expectedVersion) return json({ ok:false, code:"version_conflict", current:prior ? {projectId,...prior} : null }, 409);
        if (request.method === "DELETE") {
          if(prior.storage==='profile')await db.prepare("DELETE FROM project_workspace_profiles WHERE user_id=? AND project_id=? AND version=?").bind(owner,projectId,body.expectedVersion).run();
          else await db.prepare("DELETE FROM project_module_links WHERE user_id=? AND project_id=? AND version=?").bind(owner,projectId,body.expectedVersion).run();
          const remains = await db.prepare("SELECT project_id FROM project_module_links WHERE user_id=? AND project_id=? UNION ALL SELECT project_id FROM project_workspace_profiles WHERE user_id=? AND project_id=? LIMIT 1").bind(owner,projectId,owner,projectId).first();
          if (remains) return json({ ok:false, code:"version_conflict" }, 409);
          return json({ ok:true, removed:true });
        }
        const other=await db.prepare("SELECT project_id FROM project_module_links WHERE user_id=? AND module_id=? AND project_id<>? UNION ALL SELECT project_id FROM project_workspace_profiles WHERE user_id=? AND workspace_kind=? AND project_id<>? LIMIT 1").bind(owner,body.module,projectId,owner,body.module,projectId).first();if(other)return json({ok:false,code:"module_already_linked"},409);
        if(prior.storage==='profile'&&body.module==='patent')await db.prepare("UPDATE project_workspace_profiles SET version=version+1,updated_at=? WHERE user_id=? AND project_id=? AND version=?").bind(now(),owner,projectId,body.expectedVersion).run();
        else if(prior.storage==='module'&&body.module!=='patent')await db.prepare("UPDATE project_module_links SET module_id=?,version=version+1,updated_at=? WHERE user_id=? AND project_id=? AND version=?").bind(body.module,now(),owner,projectId,body.expectedVersion).run();
        else if(prior.storage==='module'&&body.module==='patent'){await db.batch([db.prepare("DELETE FROM project_module_links WHERE user_id=? AND project_id=? AND version=?").bind(owner,projectId,body.expectedVersion),db.prepare("INSERT INTO project_workspace_profiles(user_id,project_id,workspace_kind,version,updated_at) VALUES(?,?,?, ?,?)").bind(owner,projectId,'patent',body.expectedVersion+1,now())]);}
        else {await db.batch([db.prepare("DELETE FROM project_workspace_profiles WHERE user_id=? AND project_id=? AND version=?").bind(owner,projectId,body.expectedVersion),db.prepare("INSERT INTO project_module_links(user_id,project_id,module_id,version,updated_at) VALUES(?,?,?,?,?)").bind(owner,projectId,body.module,body.expectedVersion+1,now())]);}
        const updated = body.module==='patent'?await db.prepare("SELECT workspace_kind AS module,version,updated_at AS updatedAt FROM project_workspace_profiles WHERE user_id=? AND project_id=?").bind(owner,projectId).first():await db.prepare("SELECT module_id AS module,version,updated_at AS updatedAt FROM project_module_links WHERE user_id=? AND project_id=?").bind(owner,projectId).first();
        if (!updated || updated.version !== body.expectedVersion+1) return json({ ok:false, code:"version_conflict", current:updated ? {projectId,...updated} : null }, 409);
        return json({ ok:true, link:{projectId,...updated} });
      }
      const link = body.module==='patent'?await db.prepare("SELECT workspace_kind AS module,version,updated_at AS updatedAt FROM project_workspace_profiles WHERE user_id=? AND project_id=?").bind(owner,projectId).first():await db.prepare("SELECT module_id AS module,version,updated_at AS updatedAt FROM project_module_links WHERE user_id=? AND project_id=?").bind(owner,projectId).first();
      return json({ ok:true, link:{projectId,...link} }, 201);
    } catch (error) {
      if (/UNIQUE constraint failed: (project_module_links\.user_id, project_module_links\.module_id|project_workspace_profile_owner_kind_idx)/i.test(String(error?.message))) return json({ ok:false, code:"module_already_linked" }, 409);
      return json({ ok:false, code:"storage_unavailable" }, 503);
    }
  };
}
