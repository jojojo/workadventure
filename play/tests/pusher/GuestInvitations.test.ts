// @vitest-environment node
import type { Server } from "http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";

const state = vi.hoisted(() => ({
    values: new Map<string, string>(),
    sets: new Map<string, Set<string>>(),
    tags: ["editor"],
}));
vi.mock("../../src/pusher/enums/EnvironmentVariable", async () => ({
    ...(await import("./mocks/pusherEnvironmentVariableMock")),
    GUEST_INVITES_ENABLED: true,
    FRONT_URL: "https://play.test",
    DISABLE_ANONYMOUS: true,
}));
vi.mock("../../src/pusher/services/RedisClient", () => ({ getRedisClient: () => Promise.resolve(store) }));
vi.mock("../../src/pusher/services/OpenIDClient", () => ({
    openIDClient: { checkTokenAuth: vi.fn(() => Promise.resolve({ tags: state.tags })) },
}));
vi.mock("../../src/pusher/services/MatrixProvider", () => ({ matrixProvider: {} }));
vi.mock("../../src/pusher/services/AdminService", () => ({
    adminService: {
        fetchMemberDataByUuid: vi.fn(() =>
            Promise.resolve({ status: "ok", userUuid: "guest", tags: ["admin"], canEdit: true }),
        ),
        fetchMapDetails: vi.fn(() =>
            Promise.resolve({
                mapUrl: "https://maps.test/map.tmj",
                group: "default",
                authenticationMandatory: true,
                canEdit: true,
            }),
        ),
    },
}));
const store = {
    get: vi.fn((key: string) => Promise.resolve(state.values.get(key) ?? null)),
    set: vi.fn((key: string, value: string) => {
        state.values.set(key, value);
        return Promise.resolve("OK");
    }),
    del: vi.fn((key: string) => Promise.resolve(Number(state.values.delete(key)))),
    sAdd: vi.fn((key: string, value: string) => {
        const set = state.sets.get(key) ?? new Set<string>();
        set.add(value);
        state.sets.set(key, set);
        return Promise.resolve(1);
    }),
    sMembers: vi.fn((key: string) => Promise.resolve([...(state.sets.get(key) ?? [])])),
    sRem: vi.fn((key: string, value: string) => Promise.resolve(Number(state.sets.get(key)?.delete(value)))),
    expire: vi.fn(() => Promise.resolve(true)),
};
const { GuestInvitationService, guestInvitationService } =
    await import("../../src/pusher/services/GuestInvitationService");
const { jwtTokenManager } = await import("../../src/pusher/services/JWTTokenManager");
const { registerGuestInvitationRoutes } = await import("../../src/pusher/controllers/GuestInvitationController");
const { AuthenticateController } = await import("../../src/pusher/controllers/AuthenticateController");
const { MapController } = await import("../../src/pusher/controllers/MapController");
const room = "https://play.test/~/mon-bureau/hall.wam";
let server: Server | undefined;
beforeEach(() => {
    state.values.clear();
    state.sets.clear();
    state.tags = ["editor"];
});
afterEach(async () => {
    vi.useRealTimers();
    const closing = server;
    server = undefined;
    if (closing)
        await new Promise<void>((resolve) => {
            closing.close(() => resolve());
        });
});

async function api() {
    const app = express();
    app.use(express.json());
    registerGuestInvitationRoutes(app);
    new AuthenticateController(app);
    new MapController(app);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => {
        server?.once("listening", resolve);
    });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing test port");
    return `http://127.0.0.1:${address.port}`;
}

describe("guest invitation lifecycle", () => {
    it("stores only a hash, preserves room scope and refuses invalid rooms and durations", async () => {
        const { invitation, token } = await guestInvitationService.create("owner", room + "#start", 1);
        expect(await guestInvitationService.redeem(token)).toEqual(invitation);
        expect(JSON.stringify([...state.values])).not.toContain(token);
        expect(invitation.room).toBe(room);
        await expect(
            guestInvitationService.assertActive(invitation.id, room.replace("hall", "private")),
        ).rejects.toThrow();
        await expect(guestInvitationService.create("owner", "https://evil.test/~/map.wam", 1)).rejects.toThrow();
        await expect(guestInvitationService.create("owner", "https://play.test/_/global/map.tmj", 1)).rejects.toThrow();
        await expect(guestInvitationService.create("owner", room, 999)).rejects.toThrow();
        await expect(guestInvitationService.redeem("invalid")).rejects.toThrow();
        expect(await guestInvitationService.list("other-owner", room)).toEqual([]);
    });
    it("revokes all active sessions, prevents redemption and disallows revocation by another owner", async () => {
        const { invitation, token } = await guestInvitationService.create("owner", room, 8);
        const close = vi.fn();
        const cleanup = guestInvitationService.watch(invitation.id, close);
        try {
            await expect(guestInvitationService.revoke(invitation.id, "other")).rejects.toThrow();
            expect(close).not.toHaveBeenCalled();
            await guestInvitationService.revoke(invitation.id, "owner");
            expect(close).toHaveBeenCalledOnce();
            await expect(guestInvitationService.redeem(token)).rejects.toThrow();
        } finally {
            cleanup();
        }
    });
    it("expires existing sessions and fails closed if Redis is unavailable or invitations are disabled", async () => {
        vi.useFakeTimers();
        const { invitation, token } = await guestInvitationService.create("owner", room, 1);
        const close = vi.fn();
        const cleanup = guestInvitationService.watch(invitation.id, close);
        try {
            vi.setSystemTime(Date.now() + 3600001);
            await vi.advanceTimersByTimeAsync(15000);
            expect(close).toHaveBeenCalled();
            await expect(guestInvitationService.redeem(token)).rejects.toThrow();
        } finally {
            cleanup();
        }
        const unavailable = new GuestInvitationService(
            () => Promise.resolve(null),
            () => true,
            Date.now,
            () => "https://play.test",
        );
        await expect(unavailable.assertActive(invitation.id)).rejects.toThrow();
        const disabled = new GuestInvitationService(
            () => Promise.resolve(store),
            () => false,
            Date.now,
            () => "https://play.test",
        );
        await expect(disabled.create("owner", room, 1)).rejects.toThrow();
    });
    it("issues expiring guest JWTs without OIDC access, Matrix identity or privilege tags", async () => {
        const { invitation } = await guestInvitationService.create("owner", room, 1);
        const token = await jwtTokenManager.createGuestToken(
            "guest-test",
            "Guest",
            invitation.id,
            invitation.expiresAt,
        );
        expect(await jwtTokenManager.verifyJWTToken(token)).toEqual({
            identifier: "guest-test",
            username: "Guest",
            guestInvitationId: invitation.id,
            tags: [],
        });
        const expired = await jwtTokenManager.createGuestToken("guest-test", "Guest", invitation.id, Date.now() - 1000);
        await expect(jwtTokenManager.verifyJWTToken(expired, true)).rejects.toThrow();
        await guestInvitationService.revoke(invitation.id, "owner");
        await expect(jwtTokenManager.verifyJWTToken(token)).rejects.toThrow();
        await expect(jwtTokenManager.verifyJWTToken(token, true)).rejects.toThrow();
    });
    it("isolates invitations between owners and recreates no secrets when listing", async () => {
        const { token } = await guestInvitationService.create("owner", room, 24);
        expect(await guestInvitationService.list("owner", room)).toHaveLength(1);
        expect(JSON.stringify(await guestInvitationService.list("owner", room))).not.toContain(token);
        expect(await guestInvitationService.list("owner", room.replace("hall", "other"))).toEqual([]);
    });
});

describe("guest invitation HTTP flow", () => {
    it("lets an authenticated editor create a link, redeem it without Cloudron, and revoke it", async () => {
        const base = await api();
        expect((await fetch(base + "/anonymLogin", { method: "POST" })).status).toBe(403);
        const member = await jwtTokenManager.createAuthToken("owner", "oidc-access", "Owner", undefined, ["editor"]);
        const headers = { "Content-Type": "application/json", Authorization: `Bearer ${member}` };
        expect(
            (
                await fetch(base + "/guest-invites", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ room, hours: 1 }),
                })
            ).status,
        ).toBe(403);
        state.tags = [];
        expect(
            (
                await fetch(base + "/guest-invites", {
                    method: "POST",
                    headers,
                    body: JSON.stringify({ room, hours: 1 }),
                })
            ).status,
        ).toBe(403);
        state.tags = ["editor"];
        const created = await fetch(base + "/guest-invites", {
            method: "POST",
            headers,
            body: JSON.stringify({ room, hours: 1 }),
        });
        expect(created.status).toBe(201);
        const link = await created.json();
        const token = new URL(link.url).hash.slice(1);
        const redeemed = await fetch(base + "/guest-invites/redeem", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token, name: "Visitor" }),
        });
        expect(redeemed.status).toBe(200);
        const guest = await redeemed.json();
        expect(guest.room).toBe(room);
        const identity = await jwtTokenManager.verifyJWTToken(guest.authToken);
        expect(identity.tags).toEqual([]);
        expect(identity.accessToken).toBeUndefined();
        expect(
            (
                await fetch(base + "/guest-invites?room=" + encodeURIComponent(room), {
                    headers: { Authorization: `Bearer ${guest.authToken}` },
                })
            ).status,
        ).toBe(403);
        const map = await fetch(base + "/map?" + new URLSearchParams({ authToken: guest.authToken, playUri: room }));
        expect(map.status).toBe(200);
        expect((await map.json()).editable).toBe(false);
        const me = await fetch(base + "/me?" + new URLSearchParams({ token: guest.authToken, playUri: room }));
        expect(me.status).toBe(200);
        expect((await me.json()).canEdit).toBe(false);
        expect(
            (
                await fetch(
                    base +
                        "/me?" +
                        new URLSearchParams({ token: guest.authToken, playUri: room.replace("hall", "private") }),
                )
            ).status,
        ).toBe(401);
        expect(
            (
                await fetch(
                    base +
                        "/map?" +
                        new URLSearchParams({ authToken: guest.authToken, playUri: room.replace("hall", "private") }),
                )
            ).status,
        ).toBe(401);
        expect((await fetch(base + "/guest-invites/" + link.invitation.id, { method: "DELETE", headers })).status).toBe(
            204,
        );
        expect(
            (
                await fetch(base + "/guest-invites/redeem", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ token, name: "Visitor" }),
                })
            ).status,
        ).toBe(403);
        expect(
            (await fetch(base + "/me?" + new URLSearchParams({ token: guest.authToken, playUri: room }))).status,
        ).toBe(401);
    });
});
