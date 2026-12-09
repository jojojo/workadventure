import { z } from "zod";

export const openIDTagsMappingSchema = z
    .string()
    .transform((value, context): unknown => {
        try {
            return JSON.parse(value);
        } catch {
            context.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Expected a JSON object mapping groups to tag arrays",
            });
            return z.NEVER;
        }
    })
    .pipe(z.record(z.string().min(1), z.array(z.string().min(1))));

export function resolveOpenIDTags(claim: unknown, mapping: Record<string, string[]> | undefined): string[] {
    if (!Array.isArray(claim) || !claim.every((value): value is string => typeof value === "string")) {
        return [];
    }
    if (mapping === undefined) {
        return [...new Set(claim)];
    }
    // An explicit mapping is an allowlist: provider groups never pass through as privilege tags.
    return [...new Set(claim.flatMap((group) => (Object.hasOwn(mapping, group) ? mapping[group] : [])))];
}
