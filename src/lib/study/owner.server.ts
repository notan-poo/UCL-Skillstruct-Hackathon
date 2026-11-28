import { getCookie, setCookie, getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { ownerCookieOptions } from "./owner-cookie";
const COOKIE = "study_owner";
export async function hashCredential(value: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
export function requireSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const expected = new URL(request.url).origin;
  const forwarded = request.headers.get("x-forwarded-host");
  const proto = request.headers.get("x-forwarded-proto");
  // Hosts supplied by the hosting proxy are compared exactly; arbitrary Origin is never accepted.
  const external = forwarded && proto ? `${proto}://${forwarded}` : null;
  if (origin && origin !== expected && origin !== external)
    throw new Error("This request must come from Study AI.");
  if (request.headers.get("sec-fetch-site") === "cross-site")
    throw new Error("Cross-site request blocked.");
}
export async function ownerContext(create = false) {
  const request = getRequest();
  if (request.method !== "GET") requireSameOrigin(request);
  setResponseHeader("Cache-Control", "private, no-store");
  const token = getCookie(COOKIE);
  // Auth against the private owner table is the sole privileged pre-authorisation lookup.
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    const hash = await hashCredential(token);
    const { data, error } = await db
      .from("browser_owners")
      .select("id")
      .eq("credential_hash", hash)
      .is("revoked_at", null)
      .maybeSingle();
    if (error) throw new Error("Saved lessons are temporarily unavailable.");
    if (data) {
      // Upgrade existing first-party credentials without changing their owner.
      setCookie(COOKIE, token, ownerCookieOptions(request));
      return { db, ownerId: data.id };
    }
  }
  if (!create) throw new Error("Open Study AI on the browser where this lesson was created.");
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  const key = await hashCredential(ip);
  const { data: allowed, error: rateError } = await db.rpc("study_throttle", {
    p_key: `new:${key}`,
    p_max: 30,
  });
  if (rateError || !allowed) throw new Error("Too many new browsers. Please try again later.");
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const credential = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const { data, error } = await db
    .from("browser_owners")
    .insert({ credential_hash: await hashCredential(credential) })
    .select("id")
    .single();
  if (error || !data) throw new Error("Could not prepare private lesson storage. Please retry.");
  setCookie(COOKIE, credential, ownerCookieOptions(request));
  return { db, ownerId: data.id };
}
export async function sessionContext(id: string) {
  const ctx = await ownerContext();
  const { data, error } = await ctx.db
    .from("sessions")
    .select("*")
    .eq("id", id)
    .eq("browser_owner_id", ctx.ownerId)
    .maybeSingle();
  if (error || !data) throw new Error("This lesson is unavailable in this browser.");
  return { ...ctx, session: data };
}
export async function throttle(ctx: Awaited<ReturnType<typeof ownerContext>>) {
  const { data, error } = await ctx.db.rpc("study_throttle", {
    p_key: `owner:${ctx.ownerId}`,
    p_max: 100,
  });
  if (error || !data)
    throw new Error("You have reached the hourly request limit. Please try later.");
}
export function clearOwnerCookie() {
  setCookie(COOKIE, "", { ...ownerCookieOptions(getRequest()), maxAge: 0 });
}
