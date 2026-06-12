// Runtime validation for admin actions. Even though the admin API sits behind
// auth, we validate the wire shape with zod before handing it to the reducer.

import { z } from "zod";
import type { Action } from "./engine";

const configSchema = z
  .object({
    groupSize: z.number().int().min(2).max(64),
    advancePerGroup: z.number().int().min(1).max(8),
    winPoints: z.number().int().min(0).max(100),
    drawPoints: z.number().int().min(0).max(100),
    lossPoints: z.number().int().min(0).max(100),
  })
  .partial();

const id = z.string().min(1).max(80);

export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SET_EVENT_NAME"), eventName: z.string().min(1).max(120) }),
  z.object({ type: z.literal("CREATE_CATEGORY"), name: z.string().min(1).max(80), config: configSchema.optional() }),
  z.object({ type: z.literal("UPDATE_CATEGORY"), categoryId: id, name: z.string().min(1).max(80).optional(), config: configSchema.optional() }),
  z.object({ type: z.literal("DELETE_CATEGORY"), categoryId: id }),
  z.object({ type: z.literal("REGISTER_ROBOT"), categoryId: id, name: z.string().min(1).max(80), team: z.string().max(80) }),
  z.object({ type: z.literal("REMOVE_ROBOT"), categoryId: id, robotId: id }),
  z.object({ type: z.literal("DRAW_GROUPS"), categoryId: id }),
  z.object({ type: z.literal("RESET_CATEGORY"), categoryId: id }),
  z.object({ type: z.literal("SET_MATCH_LIVE"), categoryId: id, matchId: id }),
  z.object({ type: z.literal("CLEAR_LIVE"), categoryId: id }),
  z.object({ type: z.literal("SET_SCORE"), categoryId: id, matchId: id, scoreA: z.number().int().min(0).max(99), scoreB: z.number().int().min(0).max(99) }),
  z.object({ type: z.literal("REOPEN_MATCH"), categoryId: id, matchId: id }),
  z.object({ type: z.literal("START_KNOCKOUT"), categoryId: id }),
]);

export function parseAction(input: unknown): Action {
  return actionSchema.parse(input) as Action;
}

// Public registration uses a narrower schema (only name + team + category).
export const registerSchema = z.object({
  categoryId: id,
  name: z.string().min(1, "Robotun adını daxil edin").max(80),
  team: z.string().max(80).optional().default(""),
});
