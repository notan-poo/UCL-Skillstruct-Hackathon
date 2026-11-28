import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { z } from "zod";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { defaultRoster } from "@/lib/study/classroom";
// Real integration tests use only the configured development Cloud. No AI calls or transcript logs.
const available = Boolean(process.env["SUPABASE_URL"] && process.env["SUPABASE_SERVICE_ROLE_KEY"]);
const begunSchema = z.object({ existing: z.boolean(), message: z.object({ id: z.string() }) });
describe.skipIf(!available)("Private session persistence", () => {
  let owner = "";
  let stranger = "";
  let session = "";
  let second = "";
  let message = "";
  const request = crypto.randomUUID();
  beforeAll(async () => {
    const { data, error } = await db
      .from("browser_owners")
      .insert([
        { credential_hash: `test-${crypto.randomUUID()}` },
        { credential_hash: `test-${crypto.randomUUID()}` },
      ])
      .select("id");
    if (error || !data?.[0] || !data[1]) throw new Error("Could not prepare test owners");
    owner = data[0].id;
    stranger = data[1].id;
    const { data: rows, error: insertError } = await db
      .from("sessions")
      .insert(
        [
          {
            browser_owner_id: owner,
            topic: "Persistence test",
            topic_key: "persistence test",
            subject: "Biology",
            year_group: "Year 10",
            personality: "forgetful",
            prior_knowledge: "none",
          },
          {
            browser_owner_id: owner,
            topic: "Persistence test",
            topic_key: "persistence test",
            subject: "Biology",
            year_group: "Year 10",
            mode: "classroom",
            classroom_students: defaultRoster.slice(0, 3),
          },
        ],
        { defaultToNull: false },
      )
      .select("id");
    if (insertError || !rows?.[0] || !rows[1]) throw new Error("Could not prepare test sessions");
    session = rows[0].id;
    second = rows[1].id;
  });
  afterAll(async () => {
    if (owner) await db.from("browser_owners").delete().eq("id", owner);
    if (stranger) await db.from("browser_owners").delete().eq("id", stranger);
  });
  it("restores the lesson's selected personality and prior knowledge", async () => {
    const result = await db
      .from("sessions")
      .select("personality,prior_knowledge")
      .eq("id", session)
      .eq("browser_owner_id", owner)
      .single();
    expect(result.error).toBeNull();
    expect(result.data).toEqual({ personality: "forgetful", prior_knowledge: "none" });
  });
  it("uses curious and little familiarity when no settings are supplied", async () => {
    const result = await db
      .from("sessions")
      .select("personality,prior_knowledge")
      .eq("id", second)
      .single();
    expect(result.error).toBeNull();
    expect(result.data).toEqual({ personality: "curious", prior_knowledge: "little" });
  });
  it("restores a separate teacher-practice classroom and all pupil personalities", async () => {
    const result = await db
      .from("sessions")
      .select("mode,classroom_students")
      .eq("id", second)
      .eq("browser_owner_id", owner)
      .single();
    expect(result.error).toBeNull();
    expect(result.data).toEqual({
      mode: "classroom",
      classroom_students: defaultRoster.slice(0, 3),
    });
    const existing = await db
      .from("sessions")
      .select("mode,classroom_students")
      .eq("id", session)
      .single();
    expect(existing.data).toEqual({ mode: "single", classroom_students: [] });
  });
  it("applies the same database turn lease and deduplication to a classroom", async () => {
    const requestId = crypto.randomUUID();
    const started = await db.rpc("study_begin_turn", {
      p_owner: owner,
      p_session: second,
      p_request: requestId,
      p_content: "Classroom explanation",
    });
    expect(started.error).toBeNull();
    const id = begunSchema.parse(started.data).message.id;
    const overlap = await db.rpc("study_begin_turn", {
      p_owner: owner,
      p_session: second,
      p_request: crypto.randomUUID(),
      p_content: "Overlapping turn",
    });
    expect(overlap.error).not.toBeNull();
    const completed = await db.rpc("study_complete_turn", {
      p_owner: owner,
      p_session: second,
      p_message: id,
      p_content: "Alex: I am listening.\n\nSam: I heard your explanation.",
      p_metadata: null,
      p_input: 20,
      p_output: 8,
      p_incomplete: false,
    });
    expect(completed.error).toBeNull();
    const repeated = await db.rpc("study_begin_turn", {
      p_owner: owner,
      p_session: second,
      p_request: requestId,
      p_content: "Classroom explanation",
    });
    expect(begunSchema.parse(repeated.data).existing).toBe(true);
    const restored = await db
      .from("sessions")
      .select("turn_count,input_tokens,output_tokens")
      .eq("id", second)
      .single();
    expect(restored.data).toEqual({ turn_count: 1, input_tokens: 20, output_tokens: 8 });
  });
  it("saves each explanation before a student reply and restores it", async () => {
    const { data, error } = await db.rpc("study_begin_turn", {
      p_owner: owner,
      p_session: session,
      p_request: request,
      p_content: "Water becomes vapour.",
    });
    expect(error).toBeNull();
    message = begunSchema.parse(data).message.id;
    const restored = await db
      .from("messages")
      .select("content,role")
      .eq("session_id", session)
      .order("sequence");
    expect(restored.data?.[0]).toEqual({ content: "Water becomes vapour.", role: "teacher" });
    const completed = await db.rpc("study_complete_turn", {
      p_owner: owner,
      p_session: session,
      p_message: message,
      p_content: "How does that happen?",
      p_metadata: { reply: "How does that happen?", confusion: 0.5, conceptsMentioned: [] },
      p_input: 50,
      p_output: 20,
      p_incomplete: false,
    });
    expect(completed.error).toBeNull();
  });
  it("deduplicates a retried completed turn", async () => {
    const repeated = await db.rpc("study_begin_turn", {
      p_owner: owner,
      p_session: session,
      p_request: request,
      p_content: "Water becomes vapour.",
    });
    expect(begunSchema.parse(repeated.data).existing).toBe(true);
    const restored = await db
      .from("sessions")
      .select("turn_count,input_tokens,output_tokens,turn_limit")
      .eq("id", session)
      .single();
    expect(restored.data).toEqual({
      turn_count: 1,
      input_tokens: 50,
      output_tokens: 20,
      turn_limit: 40,
    });
  });
  it("denies a different owner a turn or completion", async () => {
    const denied = await db.rpc("study_begin_turn", {
      p_owner: stranger,
      p_session: session,
      p_request: crypto.randomUUID(),
      p_content: "Unauthorised change",
    });
    expect(denied.error).not.toBeNull();
    const completed = await db.rpc("study_complete_turn", {
      p_owner: stranger,
      p_session: session,
      p_message: message,
      p_content: "Unauthorised",
      p_metadata: null,
      p_input: 0,
      p_output: 0,
      p_incomplete: false,
    });
    expect(completed.error).not.toBeNull();
  });
  it("enforces the 40-turn default at the database boundary", async () => {
    await db.from("sessions").update({ turn_count: 40 }).eq("id", session);
    const denied = await db.rpc("study_begin_turn", {
      p_owner: owner,
      p_session: session,
      p_request: crypto.randomUUID(),
      p_content: "Turn 41",
    });
    expect(denied.error?.message).toContain("Turn limit reached");
  });
  it("denies public reads of transcripts and private tables", async () => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Missing test public client configuration");
    const publicClient = createClient<Database>(url, key, {
      auth: { persistSession: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          headers.delete("Authorization");
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });
    for (const table of ["sessions", "messages", "reports", "beliefs", "browser_owners"] as const) {
      const result = await publicClient.from(table).select("id").limit(1);
      expect(result.data ?? []).toEqual([]);
    }
  });
  it("removes only the deleted session knowledge contributions and report", async () => {
    const { data: teacher } = await db
      .from("messages")
      .select("id")
      .eq("session_id", session)
      .eq("role", "teacher")
      .single();
    if (!teacher) throw new Error("Missing teacher evidence");
    const result = {
      overview: "Test",
      concepts: [
        {
          label: "Evaporation test",
          status: "partial",
          statement: "Water becomes vapour.",
          strength: 0.5,
          confidence: 0.5,
          explanation: "Test evidence",
          evidence: [{ messageId: teacher.id, quote: "Water becomes vapour." }],
        },
      ],
      gaps: [],
      misconceptions: [],
      suggestions: ["Example", "Application"],
      rubric: "Test rubric",
      links: [],
    };
    for (const id of [session, second]) {
      const saved = await db.rpc("study_save_report", {
        p_owner: owner,
        p_session: id,
        p_result: result,
        p_model: "mock",
        p_input: 10,
        p_output: 10,
      });
      expect(saved.error).toBeNull();
    }
    const denied = await db.rpc("study_delete_session", { p_owner: stranger, p_session: session });
    expect(denied.error).toBeNull();
    expect((await db.from("sessions").select("id").eq("id", session)).data).toHaveLength(1);
    const deleted = await db.rpc("study_delete_session", { p_owner: owner, p_session: session });
    expect(deleted.error).toBeNull();
    expect((await db.from("messages").select("id").eq("session_id", session)).data).toEqual([]);
    expect((await db.from("reports").select("id").eq("session_id", session)).data).toEqual([]);
    expect((await db.from("beliefs").select("id").eq("session_id", session)).data).toEqual([]);
    expect((await db.from("beliefs").select("id").eq("session_id", second)).data).toHaveLength(1);
  });
});
