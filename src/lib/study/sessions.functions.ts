import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ownerContext, sessionContext, throttle, clearOwnerCookie } from "./owner.server";
import { topicKey, DEFAULT_TURN_LIMIT, reportSchema } from "../ai/schemas";
import { evaluateTranscript, EVALUATOR_MODEL } from "../ai/provider.server";
import { studentSettingsSchema } from "./student-settings";
import { lessonModeSchema, rosterSchema } from "./classroom";
const idSchema = z.object({ id: z.string().uuid() });
export const listSessions = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ page: z.number().int().min(0).default(0), reportsOnly: z.boolean().default(false) }),
  )
  .handler(async ({ data }) => {
    const { db, ownerId } = await ownerContext(true);
    let query = db
      .from("sessions")
      .select("*, reports(id)", { count: "exact" })
      .eq("browser_owner_id", ownerId)
      .order("created_at", { ascending: false });
    if (data.reportsOnly) query = query.eq("status", "completed");
    const { data: rows, error, count } = await query.range(data.page * 8, data.page * 8 + 7);
    if (error) throw new Error("Could not load your saved lessons.");
    return { sessions: rows ?? [], total: count ?? 0 };
  });
export const createSession = createServerFn({ method: "POST" })
  .inputValidator(
    z
      .object({
        topic: z.string().trim().min(2).max(120),
        subject: z.string().trim().min(1).max(60),
        yearGroup: z.string().min(1).max(30),
      })
      .extend(studentSettingsSchema.shape)
      .extend({
        mode: z.enum(["single", "classroom"]).default("single"),
        classroomStudents: z.array(z.unknown()).default([]),
      })
      .transform((data) => ({ ...data, ...lessonModeSchema.parse(data) })),
  )
  .handler(async ({ data }) => {
    const ctx = await ownerContext(true);
    await throttle(ctx);
    const configured = Number(process.env["SESSION_TURN_LIMIT"] ?? DEFAULT_TURN_LIMIT);
    const limit =
      Number.isInteger(configured) && configured > 0 && configured <= 100
        ? configured
        : DEFAULT_TURN_LIMIT;
    const { data: session, error } = await ctx.db
      .from("sessions")
      .insert({
        browser_owner_id: ctx.ownerId,
        topic: data.topic,
        topic_key: topicKey(data.topic),
        subject: data.subject,
        year_group: data.yearGroup,
        personality: data.personality,
        prior_knowledge: data.priorKnowledge,
        turn_limit: limit,
        mode: data.mode,
        classroom_students: data.classroomStudents,
      })
      .select("id")
      .single();
    if (error || !session) throw new Error("Could not save your new lesson. Please retry.");
    return session;
  });
export const getSession = createServerFn({ method: "POST" })
  .inputValidator(idSchema)
  .handler(async ({ data }) => {
    const ctx = await sessionContext(data.id);
    const { data: messages, error } = await ctx.db
      .from("messages")
      .select("*")
      .eq("session_id", data.id)
      .order("sequence")
      .limit(202);
    if (error) throw new Error("Could not restore this conversation.");
    const { data: report } = await ctx.db
      .from("reports")
      .select("id")
      .eq("session_id", data.id)
      .maybeSingle();
    return { session: ctx.session, messages: messages ?? [], reportId: report?.id ?? null };
  });
export const finishSession = createServerFn({ method: "POST" })
  .inputValidator(idSchema)
  .handler(async ({ data }) => {
    const ctx = await sessionContext(data.id);
    const { db, ownerId, session } = ctx;
    const { data: existing } = await db
      .from("reports")
      .select("id")
      .eq("session_id", data.id)
      .maybeSingle();
    if (existing) return existing;
    if (session.locked_at && Date.now() - Date.parse(session.locked_at) < 300000)
      throw new Error("Wait for the student to finish replying.");
    await throttle(ctx);
    const { data: locked, error: lockError } = await db
      .from("sessions")
      .update({ status: "evaluating", locked_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("browser_owner_id", ownerId)
      .or(`locked_at.is.null,locked_at.lt.${new Date(Date.now() - 300000).toISOString()}`)
      .select("id")
      .maybeSingle();
    if (lockError || !locked) throw new Error("A report is already being prepared. Please wait.");
    try {
      const { data: messages, error } = await db
        .from("messages")
        .select("id,role,content")
        .eq("session_id", data.id)
        .eq("state", "complete")
        .order("sequence")
        .limit(202);
      if (error) throw new Error("Could not read the saved lesson.");
      const { report, usage } = await evaluateTranscript(
        messages ?? [],
        `${session.topic}; ${session.subject}; ${session.year_group}${session.mode === "classroom" ? `; Teacher-practice classroom; simulated roster: ${JSON.stringify(rosterSchema.parse(session.classroom_students))}` : ""}`,
      );
      const { data: id, error: saveError } = await db.rpc("study_save_report", {
        p_owner: ownerId,
        p_session: data.id,
        p_result: report,
        p_model: EVALUATOR_MODEL,
        p_input: usage.input,
        p_output: usage.output,
      });
      if (saveError || !id) throw new Error("Your report could not be saved.");
      return { id };
    } catch {
      await db
        .from("sessions")
        .update({ status: "active", locked_at: null, usage_incomplete: true })
        .eq("id", data.id)
        .eq("browser_owner_id", ownerId);
      throw new Error("The report could not be completed. Your lesson is saved; please retry.");
    }
  });
export const getReport = createServerFn({ method: "POST" })
  .inputValidator(idSchema)
  .handler(async ({ data }) => {
    const { db, ownerId } = await ownerContext();
    const { data: row, error } = await db
      .from("reports")
      .select("*,sessions!inner(*)")
      .eq("id", data.id)
      .eq("sessions.browser_owner_id", ownerId)
      .maybeSingle();
    if (error || !row) throw new Error("This report is unavailable in this browser.");
    return { id: row.id, session: row.sessions, report: reportSchema.parse(row.result) };
  });
export const deleteSession = createServerFn({ method: "POST" })
  .inputValidator(idSchema)
  .handler(async ({ data }) => {
    const { db, ownerId } = await sessionContext(data.id);
    const { error } = await db.rpc("study_delete_session", {
      p_owner: ownerId,
      p_session: data.id,
    });
    if (error) throw new Error("The lesson could not be deleted. Please retry.");
    return { ok: true };
  });
export const leaveBrowser = createServerFn({ method: "POST" }).handler(async () => {
  const { db, ownerId } = await ownerContext();
  const { error } = await db
    .from("browser_owners")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", ownerId);
  if (error) throw new Error("Could not leave this browser. Please retry.");
  clearOwnerCookie();
  return { ok: true };
});
