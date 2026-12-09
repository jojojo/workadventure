// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Application, Request, Response } from "express";

vi.mock("../../src/pusher/enums/EnvironmentVariable", async () => ({
    ...(await import("./mocks/pusherEnvironmentVariableMock")),
}));

const { fetchMemberDataByUuid, checkTokenAuthWithRefresh } = vi.hoisted(() => ({
    fetchMemberDataByUuid: vi.fn(),
    checkTokenAuthWithRefresh: vi.fn(),
}));
vi.mock("../../src/pusher/services/AdminService", () => ({ adminService: { fetchMemberDataByUuid } }));
vi.mock("../../src/pusher/services/OpenIDClient", () => ({ openIDClient: { checkTokenAuthWithRefresh } }));

const { AuthenticateController } = await import("../../src/pusher/controllers/AuthenticateController");
const { jwtTokenManager } = await import("../../src/pusher/services/JWTTokenManager");

describe("/me", () => {
    beforeEach(() => vi.clearAllMocks());
    it.each([true, false])(
        "drops removed tags and renews the JWT whether the access token refreshed: %s",
        async (refreshed) => {
            const routes = new Map<string, (req: Request, res: Response) => Promise<void>>();
            const app = {
                get: (path: string, handler: never) => routes.set(path, handler),
                post: vi.fn(),
                options: vi.fn(),
            };
            new AuthenticateController(app as unknown as Application);

            const staleToken = await jwtTokenManager.createAuthToken(
                "john@example.com",
                "expired-access",
                "John",
                "en-US",
                ["admin"],
                undefined,
                "encrypted-refresh-1",
            );
            checkTokenAuthWithRefresh.mockResolvedValue({
                userInfo: { sub: "1", locale: "en", tags: ["admin"], canEdit: true },
                claims: { username: "John", locale: "en-US", tags: ["member"] },
                accessToken: "renewed-access",
                encryptedRefreshToken: "encrypted-refresh-2",
                refreshed,
            });
            fetchMemberDataByUuid.mockResolvedValue({ status: "ok", tags: ["member"], canEdit: false });

            const json = vi.fn();
            await routes.get("/me")?.(
                {
                    query: { token: staleToken, playUri: "http://play.test/_/global/map.json" },
                    header: () => undefined,
                } as never,
                { json, status: vi.fn(), send: vi.fn() } as never,
            );

            expect(checkTokenAuthWithRefresh).toHaveBeenCalledWith("expired-access", "encrypted-refresh-1");
            const adminArgs = fetchMemberDataByUuid.mock.calls[0];
            expect(adminArgs[1]).toBe("renewed-access");
            expect(adminArgs[7]).toEqual(["member"]);

            expect(json.mock.calls[0][0].tags).toEqual(["member"]);
            expect(json.mock.calls[0][0].canEdit).toBe(false);
            expect(json.mock.calls[0][0].locale).toBe("en-US");
            const authToken = json.mock.calls[0][0].authToken as string;
            const renewed = await jwtTokenManager.verifyJWTToken(authToken, false);
            expect(renewed.accessToken).toBe("renewed-access");
            expect(renewed.encryptedRefreshToken).toBe("encrypted-refresh-2");
            expect(renewed.tags).toEqual(["member"]);
        },
    );
});
