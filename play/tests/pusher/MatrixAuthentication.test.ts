// @vitest-environment node
import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createClient } from "matrix-js-sdk";
import { matrixAuthenticationUrl, matrixSsoRedirectUrl } from "../../src/common/MatrixAuthentication";

vi.mock("../../src/front/Enum/EnvironmentVariable", () => ({
    MATRIX_AUTHENTICATION_URI: undefined,
    MATRIX_PUBLIC_URI: undefined,
}));
import { matrixAuthenticationFetch } from "../../src/front/Chat/Connection/Matrix/MatrixAuthenticationFetch";

const closeServers: (() => Promise<void>)[] = [];
afterEach(async () => {
    await Promise.all(closeServers.splice(0).map((close) => close()));
});

async function server(handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>) {
    const instance = createServer((req, res) => {
        Promise.resolve()
            .then(() => handler(req, res))
            .catch((error: unknown) => {
                res.writeHead(500).end(String(error));
            });
    });
    await new Promise<void>((resolve) => {
        instance.listen(0, "127.0.0.1", resolve);
    });
    closeServers.push(
        () =>
            new Promise((resolve, reject) => {
                instance.close((error) => {
                    if (error) reject(error);
                    else resolve();
                });
            }),
    );
    return `http://127.0.0.1:${(instance.address() as AddressInfo).port}`;
}

describe("delegated Matrix compatibility authentication", () => {
    it("keeps messages, media, other homeservers and lookalike paths away from MAS", () => {
        const home = "https://matrix.example.org";
        for (const path of ["/sync", "/rooms/!room/send", "/account/whoami", "/login-other"]) {
            const url = `${home}/_matrix/client/v3${path}`;
            expect(matrixAuthenticationUrl(url, home, "https://auth.example.org")).toBe(url);
        }
        const media = `${home}/_matrix/media/v3/download/example.org/id`;
        expect(matrixAuthenticationUrl(media, home, "https://auth.example.org")).toBe(media);
        const other = "https://other.example.org/_matrix/client/v3/login";
        expect(matrixAuthenticationUrl(other, home, "https://auth.example.org")).toBe(other);
        const login = `${home}/_matrix/client/v3/login`;
        expect(matrixAuthenticationUrl(login, home, undefined)).toBe(login);
    });

    it("routes browser and desktop SSO to MAS without replaying Synapse's provider ID", () => {
        const callback = "https://play.example.org/matrix-callback";
        const mas = matrixSsoRedirectUrl(
            "https://matrix.example.org",
            callback,
            "oidc-cloudron",
            "https://auth.example.org",
        );
        expect(mas.origin).toBe("https://auth.example.org");
        expect(mas.pathname).toBe("/_matrix/client/v3/login/sso/redirect");
        expect(mas.searchParams.get("redirectUrl")).toBe(callback);
        const classic = matrixSsoRedirectUrl("https://matrix.example.org", callback, "oidc-cloudron", undefined);
        expect(classic.pathname).toBe("/_matrix/client/v3/login/sso/redirect/oidc-cloudron");
    });

    it("preserves Request bodies, authorization and abort signals when routing logout", async () => {
        const delegate = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}"));
        const controller = new AbortController();
        const request = new Request("https://matrix.example.org/_matrix/client/v3/logout", {
            method: "POST",
            headers: { Authorization: "Bearer test-access" },
            body: "{}",
            signal: controller.signal,
        });
        await matrixAuthenticationFetch(delegate, "https://matrix.example.org", "https://auth.example.org")(request);
        const routed = delegate.mock.calls[0][0];
        expect(routed).toBeInstanceOf(Request);
        if (!(routed instanceof Request)) throw new Error("Expected Request");
        expect(routed.url).toBe("https://auth.example.org/_matrix/client/v3/logout");
        expect(routed.headers.get("Authorization")).toBe("Bearer test-access");
        expect(await routed.text()).toBe("{}");
        controller.abort();
        expect(routed.signal.aborted).toBe(true);
    });

    it("uses the real SDK to log in, rotate tokens, read identity/rooms and log out across two servers", async () => {
        const seen: string[] = [];
        const home = await server((req, res) => {
            seen.push(`synapse ${req.url}`);
            res.setHeader("Content-Type", "application/json");
            if (req.url === "/_matrix/client/v3/account/whoami") {
                expect(req.headers.authorization).toBe("Bearer access-2");
                res.end(JSON.stringify({ user_id: "@alice:example.org", device_id: "existing-device" }));
            } else if (req.url === "/_matrix/client/v3/joined_rooms") {
                res.end(JSON.stringify({ joined_rooms: ["!room:example.org"] }));
            } else {
                res.writeHead(404).end(JSON.stringify({ errcode: "M_UNRECOGNIZED", error: "Unrecognized request" }));
            }
        });
        const mas = await server(async (req, res) => {
            seen.push(`mas ${req.url}`);
            res.setHeader("Content-Type", "application/json");
            let body = "";
            for await (const part of req) body += String(part);
            if (req.url === "/_matrix/client/v3/login") {
                expect(JSON.parse(body)).toMatchObject({
                    type: "m.login.token",
                    token: "sso-token",
                    refresh_token: true,
                });
                res.end(
                    JSON.stringify({
                        user_id: "@alice:example.org",
                        device_id: "existing-device",
                        access_token: "access-1",
                        refresh_token: "refresh-1",
                    }),
                );
            } else if (req.url === "/_matrix/client/v3/refresh") {
                expect(JSON.parse(body)).toEqual({ refresh_token: "refresh-1" });
                res.end(
                    JSON.stringify({ access_token: "access-2", refresh_token: "refresh-2", expires_in_ms: 300000 }),
                );
            } else if (req.url === "/_matrix/client/v3/logout") {
                expect(req.headers.authorization).toBe("Bearer access-2");
                res.end("{}");
            } else {
                res.writeHead(404).end("{}");
            }
        });
        const fetchFn = matrixAuthenticationFetch(fetch, home, mas);
        const client = createClient({ baseUrl: home, fetchFn });
        const login = await client.loginRequest({ type: "m.login.token", token: "sso-token", refresh_token: true });
        expect(login.device_id).toBe("existing-device");
        const renewed = await client.refreshToken(login.refresh_token!);
        expect(renewed.refresh_token).toBe("refresh-2");
        const session = createClient({ baseUrl: home, fetchFn, accessToken: renewed.access_token });
        expect(await session.whoami()).toMatchObject({ user_id: login.user_id, device_id: login.device_id });
        expect((await session.getJoinedRooms()).joined_rooms).toEqual(["!room:example.org"]);
        await session.logout();
        expect(seen).toEqual([
            "mas /_matrix/client/v3/login",
            "mas /_matrix/client/v3/refresh",
            "synapse /_matrix/client/v3/account/whoami",
            "synapse /_matrix/client/v3/joined_rooms",
            "mas /_matrix/client/v3/logout",
        ]);
    });
});
