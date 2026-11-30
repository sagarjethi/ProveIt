import { z } from "zod";

/** A solving strategy is data: nodes are roles, edges are hand-offs on an outcome. */
export const Template = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(1),
    description: z.string().min(1),
    entry: z.string().min(1),
    maxSteps: z.number().int().positive().max(100),
    nodes: z
      .array(
        z.strictObject({
          id: z.string().min(1),
          role: z.enum(["prover", "scout", "splitter", "helpers", "lead", "checker", "gate"]),
          model: z.enum(["strong", "fast", "creative"]),
          maxTurns: z.number().int().positive().max(100).optional(),
          parallel: z.number().int().positive().max(16).optional(),
          effort: z.enum(["low", "medium", "high", "max"]).optional(),
        }),
      )
      .min(1),
    edges: z.array(
      z.strictObject({
        from: z.string().min(1),
        to: z.string().min(1),
        on: z.enum(["ok", "failed", "any"]),
      }),
    ),
  })
  .superRefine((template, ctx) => {
    const ids = new Set(template.nodes.map((n) => n.id));
    if (ids.size !== template.nodes.length) ctx.addIssue({ code: "custom", message: "duplicate node id" });
    if (!ids.has(template.entry)) ctx.addIssue({ code: "custom", message: `entry ${template.entry} is not a node` });
    for (const edge of template.edges) {
      if (!ids.has(edge.from) || !ids.has(edge.to)) {
        ctx.addIssue({ code: "custom", message: `edge ${edge.from} -> ${edge.to} references an unknown node` });
      }
    }
  });
export type Template = z.infer<typeof Template>;
