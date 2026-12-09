// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/pusher/enums/EnvironmentVariable", async () => ({
    ...(await import("./mocks/pusherEnvironmentVariableMock")),
    OPENID_TAGS_MAPPING: { "r-cto": ["editor"] },
    OPID_TAGS_CLAIM: "groups",
    MAP_EDITOR_ALLOW_ALL_USERS: false,
    MAP_EDITOR_ALLOWED_USERS: [],
    ENABLE_MAP_EDITOR: true,
}));
vi.mock("../../src/pusher/services/LocalWokaService", () => ({
    localWokaService: { fetchWokaDetails: vi.fn().mockResolvedValue([]) },
}));
const { openIDClient } = await import("../../src/pusher/services/OpenIDClient");
const { localAdmin } = await import("../../src/pusher/services/LocalAdmin");
afterEach(() => vi.restoreAllMocks());

async function membership(tags: string[], path: string) {
    const result = await localAdmin.fetchMemberDataByUuid(
        "user@example.org",
        undefined,
        `https://play.example.org/${path}`,
        "127.0.0.1",
        [],
        undefined,
        undefined,
        tags,
    );
    if (!("canEdit" in result)) throw new Error("Expected member response");
    return result.canEdit;
}

describe("Cloudron groups and map editing", () => {
    it.each([
        { groups: ["r-cto", "staff"], expected: true },
        { groups: ["admin", "editor", "staff"], expected: false },
        { groups: [], expected: false },
    ])("maps $groups to editing=$expected on login in both room formats", async ({ groups, expected }) => {
        // Desktop transactions supply the same verified callback state and PKCE as browser cookies.
        const client = {
            callbackParams: vi.fn().mockReturnValue({ state: "state" }),
            callback: vi.fn().mockResolvedValue({ access_token: "access" }),
            userinfo: vi.fn(),
        };
        vi.spyOn(openIDClient as unknown as { initClient: () => Promise<unknown> }, "initClient").mockResolvedValue(
            client,
        );
        client.userinfo.mockResolvedValue({ sub: "user", email: "user@example.org", groups });
        const user = await openIDClient.getUserInfo(
            { url: "/openid-callback" } as never,
            { clearCookie: vi.fn() } as never,
            "https://play.example.org/~/map.wam",
            { state: "state", codeVerifier: "verifier" },
        );
        expect(user.tags).toEqual(expected ? ["editor"] : []);
        const permissions = await Promise.all(
            ["~/map.wam", "_/global/maps.example.org/map.tmj"].map((path) => membership(user.tags ?? [], path)),
        );
        expect(permissions).toEqual([expected, expected]);
    });
    it("removes the editor tag when refreshed provider membership no longer includes r-cto", async () => {
        const encrypted = (openIDClient as unknown as { encrypt: (token: string) => string }).encrypt("refresh");
        const userinfo = vi
            .fn()
            .mockRejectedValueOnce(Object.assign(new Error("expired"), { error: "invalid_token" }))
            .mockResolvedValue({ sub: "user", groups: ["editor", "staff"] });
        vi.spyOn(openIDClient as unknown as { initClient: () => Promise<unknown> }, "initClient").mockResolvedValue({
            userinfo,
            refresh: vi.fn().mockResolvedValue({ access_token: "new-access" }),
        });
        const renewed = await openIDClient.checkTokenAuthWithRefresh("old-access", encrypted);
        expect(renewed.refreshed).toBe(true);
        expect(renewed.claims.tags).toEqual([]);
        expect(await membership(renewed.claims.tags, "~/map.wam")).toBe(false);
    });
});
