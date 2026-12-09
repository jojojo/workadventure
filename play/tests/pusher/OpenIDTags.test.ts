import { describe, expect, it } from "vitest";
import { openIDTagsMappingSchema, resolveOpenIDTags } from "../../src/pusher/services/OpenIDTags";
import { ValidatedEnvironmentVariables } from "../../src/pusher/enums/EnvironmentVariableValidator";

const mapping = { "r-cto": ["editor"] };

describe("OIDC tag mapping", () => {
    it("only grants explicitly mapped tags, even when another group is named admin or editor", () => {
        expect(resolveOpenIDTags(["r-cto", "staff", "admin", "editor"], mapping)).toEqual(["editor"]);
        expect(resolveOpenIDTags(["staff", "admin", "editor"], mapping)).toEqual([]);
        expect(resolveOpenIDTags(["R-CTO", "r-cto-extra", " r-cto", "toString", "__proto__"], mapping)).toEqual([]);
    });
    it("deduplicates tags and supports multiple explicit groups", () => {
        expect(resolveOpenIDTags(["a", "b", "a"], { a: ["editor"], b: ["editor", "member"] })).toEqual([
            "editor",
            "member",
        ]);
    });
    it.each([undefined, null, "r-cto", {}, ["r-cto", 1]])("denies malformed claims %j", (claim) => {
        expect(resolveOpenIDTags(claim, mapping)).toEqual([]);
    });
    it("preserves valid direct tags only when mapping is not configured", () => {
        expect(resolveOpenIDTags(["member", "editor"], undefined)).toEqual(["member", "editor"]);
        expect(resolveOpenIDTags(["editor"], {})).toEqual([]);
    });
    it("parses the configured mapping through the environment validator", () => {
        const result = ValidatedEnvironmentVariables.parse({
            SECRET_KEY: "test-secret",
            API_URL: "http://back:50051",
            MAP_STORAGE_API_TOKEN: "test-token",
            ICON_URL: "https://icon.example.org",
            OPENID_TAGS_MAPPING: JSON.stringify(mapping),
        });
        expect(result.OPENID_TAGS_MAPPING).toEqual(mapping);
    });
    it.each(["", "{", "null", "[]", '{"r-cto":"editor"}', '{"r-cto":[1]}', '{"r-cto":[""]}'])(
        "rejects malformed configuration %s instead of passing groups through",
        (value) => {
            expect(openIDTagsMappingSchema.safeParse(value).success).toBe(false);
        },
    );
});
