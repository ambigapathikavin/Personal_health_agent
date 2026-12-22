"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "./db";
import { generateCoachReply } from "./coach";
import { getCoachContext, getAiMessages, loadAiMessages, loadCoachContext } from "./data";
import { uid } from "./utils";
import { assertAuthorizedMutation } from "./supabase/server";
import { addHostedCoachMessage, getHostedConversationId } from "./supabase/mutations";
import { usesHostedDatabase } from "./supabase/repository";

export async function askCoach(raw: string): Promise<{ content: string; model: string }> {
  await assertAuthorizedMutation();
  const parsed = z.string().trim().min(1).max(1000).safeParse(raw);
  if (!parsed.success) return { content: "Please enter a question of up to 1,000 characters.", model: "Local rules engine (no AI provider configured)" };
  const question = parsed.data;
  const db = usesHostedDatabase() ? null : getDb();
  const conversationId = usesHostedDatabase() ? await getHostedConversationId() : null;
  if (usesHostedDatabase()) await addHostedCoachMessage(conversationId!, "user", question, null);
  else db!.prepare("INSERT INTO ai_messages (id, role, content, model, created_at) VALUES (?, 'user', ?, NULL, ?)").run(uid("msg"), question, new Date().toISOString());
  let content: string;
  try {
    content = generateCoachReply(question, usesHostedDatabase() ? await loadCoachContext() : getCoachContext());
  } catch (error) {
    console.error("Coach context failed", error);
    content = "I couldn't read your health records right now. Your data has not been changed. Please try again.";
  }
  const model = "Local rules engine (free; no AI provider configured)";
  if (usesHostedDatabase()) await addHostedCoachMessage(conversationId!, "assistant", content, model);
  else db!.prepare("INSERT INTO ai_messages (id, role, content, model, created_at) VALUES (?, 'assistant', ?, ?, ?)").run(uid("msg"), content, model, new Date().toISOString());
  revalidatePath("/coach");
  return { content, model };
}

export async function saveCoachMessage(role: "user" | "assistant", content: string): Promise<void> {
  await assertAuthorizedMutation();
  const parsed = z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(5000) }).safeParse({ role, content });
  if (!parsed.success) return;
  if (usesHostedDatabase()) {
    const conversationId = await getHostedConversationId();
    await addHostedCoachMessage(conversationId, parsed.data.role, parsed.data.content, null);
  } else {
    getDb().prepare("INSERT INTO ai_messages (id, role, content, model, created_at) VALUES (?, ?, ?, NULL, ?)").run(uid("msg"), parsed.data.role, parsed.data.content, new Date().toISOString());
  }
  revalidatePath("/coach");
}

export async function loadCoachMessages() {
  await assertAuthorizedMutation();
  return usesHostedDatabase() ? loadAiMessages(100) : getAiMessages(100);
}
