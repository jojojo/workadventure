import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Application, Request, Response } from "express";

const mocks = vi.hoisted(() => ({
    exchangeDesktopOidcTransaction: vi.fn(),
    createDesktopAuthCode: vi.fn(),
    getUserInfo: vi.fn(),
}));

vi.mock("../../src/pusher/services/DesktopOidcTransactionService", () => ({
    desktopOidcTransactionService: { exchangeDesktopOidcTransaction: mocks.exchangeDesktopOidcTransaction },
}));
vi.mock("../../src/pusher/services/DesktopAuthService", () => ({
    desktopAuthService: { createDesktopAuthCode: mocks.createDesktopAuthCode },
}));
vi.mock("../../src/pusher/services/OpenIDClient", () => ({
    openIDClient: { getUserInfo: mocks.getUserInfo },
}));
vi.mock("../../src/pusher/services/JWTTokenManager", () => ({
    jwtTokenManager: { createAuthToken: vi.fn().mockResolvedValue("wa-token") },
}));
vi.mock("../../src/pusher/enums/EnvironmentVariable", async () => ({
    ...(await import("./mocks/pusherEnvironmentVariableMock")),
    MATRIX_PUBLIC_URI: "https://matrix.example.org",
    MATRIX_AUTHENTICATION_URI: "https://account.example.org",
}));

import { AuthenticateController } from "../../src/pusher/controllers/AuthenticateController";

type Handler = (req: Request, res: Response) => Promise<void>;

const LOOPBACK = "http://127.0.0.1:4242/auth/callback/" + "a".repeat(64) + "?state=desktop-state";

function setup() {
    const routes = new Map<string, Handler>();
    const app = {
        get: (path: string, handler: Handler) => routes.set(path, handler),
        post: () => undefined,
        options: () => undefined,
    } as unknown as Application;
    new AuthenticateController(app);
    const callback = routes.get("/openid-callback");
    if (!callback) throw new Error("no /openid-callback route");
    return callback;
}

function fakeResponse() {
    const res = {
        statusCode: 200,
        redirectedTo: undefined as string | undefined,
        status(code: number) {
            res.statusCode = code;
            return res;
        },
        type: () => res,
        send: vi.fn().mockReturnThis(),
        redirect(url: string) {
            res.redirectedTo = url;
        },
        cookie: () => res,
        clearCookie: () => res,
    };
    return res;
}

describe("AuthenticateController MAS redirects", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.getUserInfo.mockResolvedValue({
            email: "user@example.com",
            matrix_identity_provider: "oidc-cloudron",
            matrix_local_part: "user",
        });
        mocks.createDesktopAuthCode.mockResolvedValue("desktop-code");
    });

    it.each([false, true])("uses MAS compatibility SSO for desktop=%s", async (desktop) => {
        mocks.exchangeDesktopOidcTransaction.mockResolvedValue(
            desktop
                ? {
                      playUri: "https://play.example.com/~/office/hall.wam",
                      codeVerifier: "verifier",
                      callbackUrl: LOOPBACK,
                      desktop: true,
                  }
                : undefined,
        );
        const res = fakeResponse();
        await setup()(
            {
                query: { state: "S" },
                cookies: { oidc_state: "S", playUri: "https://play.example.com/~/office/hall.wam" },
            } as unknown as Request,
            res as unknown as Response,
        );
        expect(res.send).toHaveBeenCalledOnce();
        const html = res.send.mock.calls[0][0];
        expect(html).toContain("https://account.example.org/_matrix/client/v3/login/sso/redirect?");
        expect(html).toContain("localpart%3Duser");
        expect(html).not.toContain("oidc-cloudron");
        expect(html).not.toContain("https://matrix.example.org/_matrix/client/v3/login");
        expect(res.redirectedTo).toBeUndefined();
        if (desktop) expect(mocks.createDesktopAuthCode).toHaveBeenCalledOnce();
    });
});
