import { nodeShapes, spiLimits } from "@chipcanvas/core";
import { z } from "zod";
const id = z.string().trim().min(1);
const localized = z.strictObject({
  en: z.string().optional(),
  zh: z.string().optional(),
});
const point = z.strictObject({ x: z.number(), y: z.number() });
const positive = z.number().positive();
const count = z.number().int().positive();
const natural = z.number().int().nonnegative();
const level = z.enum(["high", "low", "x", "z", "data"]);
export const spiParameters = z.strictObject({
  mode: z.number().int().min(0).max(3).optional(),
  bits: z
    .number()
    .int()
    .min(spiLimits.minBits)
    .max(spiLimits.maxBits)
    .optional(),
  period: z
    .number()
    .min(spiLimits.minPeriod)
    .max(spiLimits.maxPeriod)
    .optional()
    .describe("Clock period in microseconds. Omit to use tCK."),
  transfer: z.enum(["duplex", "read", "write"]).optional(),
  data: z
    .string()
    .regex(/^(0x)?[a-f0-9]{1,16}$/i)
    .optional()
    .describe("Hexadecimal word, MSB first"),
});
const timing = z.strictObject({
  spi: spiParameters.optional(),
  id,
  unit: z.string().optional(),
  duration: positive,
  scale: positive.optional(),
  position: point.optional(),
  signals: z.array(
    z.strictObject({
      id,
      label: z.string(),
      initial: level,
      transitions: z
        .array(
          z.strictObject({
            at: z.number().nonnegative(),
            to: level,
            label: z.string().optional(),
          }),
        )
        .optional(),
    }),
  ),
  markers: z
    .array(
      z.strictObject({
        at: z.number().nonnegative(),
        end: positive.optional(),
        label: z.string().optional(),
      }),
    )
    .optional(),
});
const frame = z.strictObject({
  id,
  bitTimeUs: positive.optional(),
  fields: z
    .array(
      z.strictObject({
        id,
        name: id,
        bits: count,
        group: z.string().optional(),
        value: z.string().optional(),
        color: z.string().optional(),
      }),
    )
    .min(1),
});
const block = z.strictObject({
  shape: z.enum(nodeShapes).optional(),
  initial: z.boolean().optional(),
  selectPin: id.optional(),
  pins: z
    .array(
      z.strictObject({
        name: id,
        side: z.enum(["left", "right"]),
        offset: z.number(),
      }),
    )
    .optional(),
  clock: z
    .strictObject({
      sourceMHz: positive.optional(),
      multiply: positive,
      divide: positive,
    })
    .optional(),
  domain: z
    .strictObject({ alwaysOn: z.boolean(), members: z.array(id) })
    .optional(),
  irq: z
    .strictObject({ channel: natural, priority: natural, masked: z.boolean() })
    .optional(),
  address: z
    .strictObject({ start: id, stride: z.number().int(), count })
    .optional(),
  label: z.string(),
  layer: z.number().int().nonnegative(),
  description: z.string().optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
});
const endpoint = z.strictObject({
  componentId: id.optional(),
  portId: id.optional(),
  symbolId: id.optional(),
  pin: id.optional(),
  side: z.enum(["left", "right", "top", "bottom"]).optional(),
});
const wire = z.strictObject({
  width: count.optional(),
  showWidth: z.boolean().optional(),
  curve: z.boolean().optional(),
  source: endpoint,
  target: endpoint,
  label: z.string().optional(),
  bus: z.boolean().optional(),
  busId: id.optional(),
  arrow: z.union([z.boolean(), z.literal("both")]).optional(),
  kind: z.enum(["data", "clock", "power", "control", "reset"]).optional(),
  route: z.array(point).optional(),
});
export const operations = z
  .array(
    z.discriminatedUnion("op", [
      z.strictObject({ op: z.literal("set_spi"), spi: spiParameters }),
      z.strictObject({ op: z.literal("set_timing"), timing }),
      z.strictObject({ op: z.literal("set_frame"), frame }),
      block.extend({
        op: z.literal("add_component"),
        id,
        position: point.optional(),
      }),
      z.strictObject({
        op: z.literal("update_component"),
        id,
        changes: block.partial(),
      }),
      z.strictObject({ op: z.literal("remove_component"), id }),
      z.strictObject({ op: z.literal("move"), id, position: point }),
      wire.extend({ op: z.literal("connect"), id }),
      z.strictObject({
        op: z.literal("update_net"),
        id,
        changes: wire.partial(),
      }),
      z.strictObject({ op: z.literal("disconnect"), id }),
      z.strictObject({
        op: z.literal("layout"),
        direction: z.enum(["right", "down"]).optional(),
        padding: z.number().nonnegative().optional(),
        componentGap: z.number().nonnegative().optional(),
        layerGap: z.number().nonnegative().optional(),
      }),
      z.strictObject({ op: z.literal("rename"), title: id }),
      z.strictObject({
        op: z.literal("update_document"),
        language: z.enum(["en", "zh"]).optional(),
        theme: z.enum(["mono", "color"]).optional(),
        widthMm: z.number().min(71).max(529).optional(),
      }),
      z.strictObject({
        op: z.literal("update_figure"),
        id,
        chapter: z.number().int().positive().optional(),
        index: z.number().int().nonnegative().optional(),
        title: localized.optional(),
        caption: localized.optional(),
        view: z
          .strictObject({
            scale: z.enum(["compact", "proportional"]).optional(),
            showKey: z.boolean().optional(),
            bitsPerRow: z
              .union([z.literal(8), z.literal(16), z.literal(32)])
              .optional(),
          })
          .optional(),
      }),
      z.strictObject({
        op: z.literal("update_register"),
        id,
        description: z.string(),
      }),
      z.strictObject({
        op: z.literal("update_field"),
        id,
        fieldId: id,
        name: id.optional(),
        description: z.string().optional(),
        msb: z.number().int().nonnegative().optional(),
        lsb: z.number().int().nonnegative().optional(),
      }),
      z.strictObject({ op: z.literal("remove_region"), id }),
      z.strictObject({ op: z.literal("update_region"), id, label: id }),
      z.strictObject({
        op: z.literal("add_region"),
        id,
        label: id,
        start: id,
        end: id,
      }),
    ]),
  )
  .min(1)
  .max(500);

export type EditCommand = z.infer<typeof operations>[number];
