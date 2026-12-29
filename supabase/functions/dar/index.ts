import { createClient } from "npm:@supabase/supabase-js@2";
// @ts-ignore plain JS module
import { handle } from "./core.js";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const S = "dar_stories", P = "dar_people", bucket = sb.storage.from("dar-audio");
// deno-lint-ignore no-explicit-any
const un = async (p: any) => { const { data, error } = await p; if (error) throw error; return data; };
const st = {
  link: (h: string) => un(sb.from("dar_links").select("id,role,name,person").eq("key_hash", h).eq("active", true).maybeSingle()),
  people: () => un(sb.from(P).select("*").order("ord")),
  stories: async () => { const out = []; for (let i = 0;; i += 1000) { const r = await un(sb.from(S).select("*").order("at").order("id").range(i, i + 999)); out.push(...r); if (r.length < 1000) return out; } },
  story: (id: string) => un(sb.from(S).select("*").eq("id", id).maybeSingle()),
  count: async () => { const { count, error } = await sb.from(S).select("id", { count: "exact", head: true }); if (error) throw error; return count ?? 0; },
  addStory: (s: object) => un(sb.from(S).insert(s)),
  setStory: (id: string, s: object) => un(sb.from(S).update(s).eq("id", id)),
  delStory: (id: string) => un(sb.from(S).delete().eq("id", id)),
  putPerson: (p: object) => un(sb.from(P).upsert(p)),
  upUrl: async (p: string) => (await un(bucket.createSignedUploadUrl(p, { upsert: true }))).signedUrl,
  downUrl: async (p: string) => (await un(bucket.createSignedUrl(p, 3600))).signedUrl,
  has: async (p: string) => (await un(bucket.list("", { search: p, limit: 1 }))).length > 0,
  rm: (p: string) => un(bucket.remove([p])),
};
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type,x-dar-key", "Access-Control-Allow-Methods": "POST" };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return new Response(null, { status: 405, headers: cors });
  let b; try { b = await req.json(); } catch { b = null; }
  const r = b && typeof b === "object" ? await handle(b, req.headers.get("x-dar-key") ?? "", st) : { status: 400, body: { error: "body" } };
  return Response.json(r.body, { status: r.status, headers: { ...cors, "Cache-Control": "no-store" } });
});
