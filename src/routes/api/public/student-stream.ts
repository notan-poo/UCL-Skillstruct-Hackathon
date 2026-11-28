import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { classroomTurn, rosterSchema } from "@/lib/study/classroom";
import { buildStudentContext } from "@/lib/study/student-settings";
export const Route = createFileRoute("/api/public/student-stream")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { sessionContext, throttle, requireSameOrigin } =
          await import("@/lib/study/owner.server");
        const { studentResponse, summarise } = await import("@/lib/ai/provider.server");
        const { safetyReply, studentSchema } = await import("@/lib/ai/schemas");
        try {
          requireSameOrigin(request);
          const data = z
            .object({
              sessionId: z.string().uuid(),
              requestId: z.string().uuid(),
              content: z.string().trim().min(1).max(6000),
            })
            .parse(await request.json());
          const ctx = await sessionContext(data.sessionId);
          await throttle(ctx);
          const { data: started, error } = await ctx.db.rpc("study_begin_turn", {
            p_owner: ctx.ownerId,
            p_session: data.sessionId,
            p_request: data.requestId,
            p_content: data.content,
          });
          if (error) throw new Error(error.message);
          const begun = z
            .object({
              existing: z.boolean(),
              message: z.object({ id: z.string(), content: z.string() }),
            })
            .parse(started);
          const encoder = new TextEncoder();
          const stream = new ReadableStream<Uint8Array>({
            async start(controller) {
              let partial = "";
              let checkpoint = 0;
              let disconnected = false;
              const send = (value: unknown) => {
                if (disconnected) return;
                try {
                  controller.enqueue(encoder.encode(JSON.stringify(value) + "\n"));
                } catch {
                  disconnected = true;
                }
              };
              try {
                if (begun.existing) {
                  send({ type: "text", text: begun.message.content });
                  send({ type: "done" });
                  controller.close();
                  return;
                }
                let input = 0;
                let output = 0;
                let result;
                const safe = safetyReply(data.content);
                if (safe) {
                  result = studentSchema.parse({
                    reply: safe,
                    confusion: 0,
                    conceptsMentioned: [],
                  });
                  send({ type: "text", text: safe });
                } else {
                  const { data: messages, error: readError } = await ctx.db
                    .from("messages")
                    .select("id,role,content")
                    .eq("session_id", data.sessionId)
                    .eq("state", "complete")
                    .neq("role", "system")
                    .order("sequence")
                    .limit(202);
                  if (readError) throw readError;
                  const { data: prior } = await ctx.db
                    .from("sessions")
                    .select("id")
                    .eq("browser_owner_id", ctx.ownerId)
                    .eq("topic_key", ctx.session.topic_key)
                    .eq("subject", ctx.session.subject)
                    .eq("year_group", ctx.session.year_group)
                    .eq("status", "completed")
                    .eq("mode", "single")
                    .order("updated_at", { ascending: false })
                    .limit(20);
                  const priorIds = (prior ?? []).map((s) => s.id);
                  const { data: beliefs } = priorIds.length
                    ? await ctx.db
                        .from("beliefs")
                        .select("statement,status,concepts(label)")
                        .in("session_id", priorIds)
                        .order("last_reinforced_at", { ascending: false })
                        .limit(60)
                    : { data: [] };
                  const history = (messages ?? []).filter((m) => m.content);
                  let summary = ctx.session.summary;
                  if (history.length > 12 && ctx.session.turn_count % 6 === 0) {
                    const compact = await summarise(
                      JSON.stringify({ previous: summary, older: history.slice(0, -10) }),
                    );
                    summary = compact.text;
                    input += compact.usage.input;
                    output += compact.usage.output;
                    await ctx.db.from("sessions").update({ summary }).eq("id", data.sessionId);
                  }
                  const lesson = {
                    topic: ctx.session.topic,
                    subject: ctx.session.subject,
                    yearGroup: ctx.session.year_group,
                    summary,
                    conversation: history.slice(-12),
                  };
                  const onText = async (text: string) => {
                    partial = text;
                    send({ type: "text", text });
                    if (Date.now() - checkpoint > 1200) {
                      checkpoint = Date.now();
                      await ctx.db
                        .from("messages")
                        .update({ content: text })
                        .eq("id", begun.message.id)
                        .eq("session_id", data.sessionId);
                    }
                  };
                  const response =
                    ctx.session.mode === "classroom"
                      ? await classroomTurn(
                          rosterSchema.parse(ctx.session.classroom_students),
                          ctx.session.turn_count + 1,
                          data.content,
                          lesson,
                          studentResponse,
                          onText,
                        )
                      : await studentResponse(
                          buildStudentContext({
                            ...lesson,
                            personality: ctx.session.personality,
                            priorKnowledge: ctx.session.prior_knowledge,
                            attributedBeliefs: beliefs ?? [],
                          }),
                          onText,
                        );
                  result = response.result;
                  input += response.usage.input;
                  output += response.usage.output;
                }
                const { error: saveError } = await ctx.db.rpc("study_complete_turn", {
                  p_owner: ctx.ownerId,
                  p_session: data.sessionId,
                  p_message: begun.message.id,
                  p_content: result.reply,
                  p_metadata: result,
                  p_input: input,
                  p_output: output,
                  p_incomplete: false,
                });
                if (saveError) throw saveError;
                send({ type: "text", text: result.reply });
                send({ type: "done", metadata: result });
              } catch {
                await ctx.db.rpc("study_complete_turn", {
                  p_owner: ctx.ownerId,
                  p_session: data.sessionId,
                  p_message: begun.message.id,
                  p_content: partial,
                  p_metadata: null,
                  p_input: 0,
                  p_output: 0,
                  p_incomplete: true,
                });
                send({
                  type: "error",
                  message:
                    "The student could not finish replying. Your explanation is saved. Retry when ready.",
                });
              }
              if (!disconnected) controller.close();
            },
            cancel() {
              /* Persisted generation continues to completion; client disconnect is not permission to replay. */
            },
          });
          return new Response(stream, {
            headers: {
              "Content-Type": "application/x-ndjson",
              "Cache-Control": "private, no-store",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } catch (error) {
          return Response.json(
            { error: error instanceof Error ? error.message : "Could not open this lesson." },
            { status: 400, headers: { "Cache-Control": "no-store" } },
          );
        }
      },
    },
  },
});
