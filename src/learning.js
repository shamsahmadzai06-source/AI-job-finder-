const now = () => new Date().toISOString();
const clean = (v, n = 1000) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, n);

export async function recordLearning(env, event) {
  try {
    await env.DB.prepare(`INSERT INTO learning_events
      (event_type,area,source,actor_id,summary,details,outcome,created_at)
      VALUES (?,?,?,?,?,?,?,?)`)
      .bind(clean(event.type,80) || "observation", clean(event.area,80) || "general",
        clean(event.source,40) || "system", Number.isInteger(event.actorId) ? event.actorId : null,
        clean(event.summary,500) || "System event", event.details ? JSON.stringify(event.details).slice(0,4000) : null,
        clean(event.outcome,40) || "observed", now()).run();
  } catch { /* Learning telemetry must never break the main product. */ }
}

export async function submitFeedback(env, user, body) {
  const category = clean(body.category,40);
  const message = clean(body.message,2000);
  const page = clean(body.page,160);
  if (!["bug","design","content","feature","other"].includes(category) || message.length < 5)
    return new Response(JSON.stringify({error:"invalid_feedback"}),{status:400,headers:{"content-type":"application/json"}});
  await env.DB.prepare("INSERT INTO improvement_feedback (user_id,category,message,page,created_at) VALUES (?,?,?,?,?)")
    .bind(user?.id ?? null, category, message, page || null, now()).run();
  await recordLearning(env,{type:"user_feedback",area:category,source:"feedback",actorId:user?.id,summary:message.slice(0,300),details:{page}});
  return new Response(JSON.stringify({ok:true}),{headers:{"content-type":"application/json"}});
}

export async function learningAdmin(env, path, req) {
  if (path === "/api/admin/learning" && req.method === "GET") {
    const [totals, areas, feedback, recent, insights] = await Promise.all([
      env.DB.prepare(`SELECT COUNT(*) events,
        (SELECT COUNT(*) FROM improvement_feedback) feedback,
        (SELECT COUNT(*) FROM learning_insights) insights,
        (SELECT COUNT(*) FROM learning_events WHERE created_at>=datetime('now','-7 days')) events_7d
        FROM learning_events`).first(),
      env.DB.prepare("SELECT area,COUNT(*) count,MAX(created_at) last_seen FROM learning_events GROUP BY area ORDER BY count DESC LIMIT 12").all(),
      env.DB.prepare("SELECT status,COUNT(*) count FROM improvement_feedback GROUP BY status").all(),
      env.DB.prepare("SELECT id,event_type,area,source,summary,outcome,created_at FROM learning_events ORDER BY id DESC LIMIT 30").all(),
      env.DB.prepare("SELECT id,area,insight,evidence_count,confidence,status,updated_at FROM learning_insights ORDER BY evidence_count DESC,updated_at DESC LIMIT 20").all()
    ]);
    return Response.json({totals,areas:areas.results,feedback:feedback.results,recent:recent.results,insights:insights.results});
  }
  if (path === "/api/admin/learning/feedback" && req.method === "GET") {
    return Response.json((await env.DB.prepare("SELECT id,category,message,page,status,created_at FROM improvement_feedback ORDER BY id DESC LIMIT 100").all()).results);
  }
  if ((path.match(/^\/api\/admin\/learning\/feedback\/\d+$/)) && req.method === "POST") {
    const id = Number(path.split("/").pop()), body = await req.json().catch(()=>({}));
    if (!["new","reviewing","planned","resolved","dismissed"].includes(body.status)) return Response.json({error:"invalid_status"},{status:400});
    await env.DB.prepare("UPDATE improvement_feedback SET status=? WHERE id=?").bind(body.status,id).run();
    await recordLearning(env,{type:"feedback_triaged",area:"product",source:"admin",summary:"Feedback status changed",details:{feedbackId:id,status:body.status},outcome:body.status});
    return Response.json({ok:true});
  }
  return null;
}

export async function refreshLearningInsights(env) {
  const rows = await env.DB.prepare(`SELECT area,COUNT(*) count,MAX(created_at) last_seen
    FROM learning_events WHERE created_at>=datetime('now','-30 days')
    GROUP BY area HAVING COUNT(*)>=3`).all();
  for (const row of rows.results) {
    const insight = `Repeated activity or feedback in ${row.area}; review this area for recurring product improvements.`;
    const confidence = Math.min(0.95, 0.5 + Math.log10(row.count) * 0.25);
    await env.DB.prepare(`INSERT INTO learning_insights (area,insight,evidence_count,confidence,status,created_at,updated_at)
      VALUES (?,?,?,?,'suggested',?,?)
      ON CONFLICT(area,insight) DO UPDATE SET evidence_count=excluded.evidence_count,
      confidence=excluded.confidence,updated_at=excluded.updated_at`)
      .bind(row.area,insight,row.count,confidence,now(),now()).run();
  }
  return rows.results.length;
}
