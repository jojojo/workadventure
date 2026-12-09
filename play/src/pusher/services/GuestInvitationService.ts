import { createHash, randomBytes } from "crypto";
import { z } from "zod";
import { FRONT_URL, GUEST_INVITES_ENABLED, GUEST_INVITES_ORIGIN } from "../enums/EnvironmentVariable";

const invitationSchema = z.object({
    id: z.string().regex(/^[a-f0-9]{64}$/),
    owner: z.string(),
    room: z.string().url(),
    expiresAt: z.number(),
});
export type GuestInvitation = z.infer<typeof invitationSchema>;
type Store = {
    get(key: string): Promise<string | null>;
    set(key: string, value: string, options: { EX: number }): Promise<unknown>;
    del(key: string): Promise<unknown>;
    sAdd(key: string, member: string): Promise<unknown>;
    sMembers(key: string): Promise<string[]>;
    sRem(key: string, member: string): Promise<unknown>;
    expire(key: string, seconds: number): Promise<unknown>;
};
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const key = (id: string) => `guest-invite:${id}`;
const ownerKey = (owner: string) => `guest-invite-owner:${hash(owner)}`;

function bounded<T>(task: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const expired = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("Invitation storage timeout")), 5000);
        timer.unref();
    });
    return Promise.race([task, expired]).finally(() => clearTimeout(timer));
}

async function defaultStore(): Promise<Store | null> {
    const { getRedisClient } = await import("./RedisClient");
    return getRedisClient();
}

export class GuestInvitationService {
    private watchers = new Map<string, Set<() => void>>();
    private timer: ReturnType<typeof setInterval> | undefined;
    constructor(
        private readonly store: () => Promise<Store | null> = defaultStore,
        private readonly enabled = () => GUEST_INVITES_ENABLED,
        private readonly now = () => Date.now(),
        private readonly origin = () => new URL(GUEST_INVITES_ORIGIN ?? FRONT_URL).origin,
    ) {}

    canonicalRoom(value: string): string {
        const url = new URL(value);
        if (
            url.origin !== this.origin() ||
            url.username ||
            url.password ||
            !url.pathname.startsWith("/~/") ||
            !url.pathname.endsWith(".wam")
        )
            throw new Error("Invalid invitation room");
        return url.origin + url.pathname;
    }

    private async redis(): Promise<Store> {
        if (!this.enabled()) throw new Error("Guest invitations disabled");
        const redis = await bounded(this.store());
        if (!redis) throw new Error("Guest invitations require Redis");
        return redis;
    }

    async list(owner: string, room: string): Promise<GuestInvitation[]> {
        const canonical = this.canonicalRoom(room);
        const redis = await this.redis();
        const ids = await redis.sMembers(ownerKey(owner));
        const entries = await Promise.all(
            ids.map(async (id) => {
                const raw = await redis.get(key(id));
                if (!raw) {
                    await redis.sRem(ownerKey(owner), id);
                    return undefined;
                }
                const invite = invitationSchema.parse(JSON.parse(raw));
                return invite.owner === owner && invite.room === canonical && invite.expiresAt > this.now()
                    ? invite
                    : undefined;
            }),
        );
        return entries.filter((entry): entry is GuestInvitation => entry !== undefined);
    }

    async create(owner: string, room: string, hours: number): Promise<{ invitation: GuestInvitation; token: string }> {
        if (![1, 8, 24, 168].includes(hours)) throw new Error("Invalid invitation duration");
        if ((await this.list(owner, room)).length >= 50) throw new Error("Too many invitations");
        const redis = await this.redis();
        const token = randomBytes(32).toString("base64url");
        const invitation: GuestInvitation = {
            id: hash(token),
            owner,
            room: this.canonicalRoom(room),
            expiresAt: this.now() + hours * 3600000,
        };
        await redis.set(key(invitation.id), JSON.stringify(invitation), { EX: hours * 3600 });
        await redis.sAdd(ownerKey(owner), invitation.id);
        await redis.expire(ownerKey(owner), 8 * 86400);
        return { invitation, token };
    }

    async assertActive(id: string, room?: string): Promise<GuestInvitation> {
        if (!/^[a-f0-9]{64}$/.test(id)) throw new Error("Invalid invitation");
        const raw = await bounded((await this.redis()).get(key(id)));
        const invite = raw ? invitationSchema.parse(JSON.parse(raw)) : undefined;
        if (
            !invite ||
            invite.id !== id ||
            invite.expiresAt <= this.now() ||
            (room !== undefined && invite.room !== this.canonicalRoom(room))
        )
            throw new Error("Invitation expired or revoked");
        return invite;
    }

    async redeem(token: string): Promise<GuestInvitation> {
        if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error("Invalid invitation");
        return this.assertActive(hash(token));
    }

    async revoke(id: string, owner: string): Promise<void> {
        const invite = await this.assertActive(id);
        if (invite.owner !== owner) throw new Error("Invitation not owned by user");
        const redis = await this.redis();
        await redis.del(key(id));
        await redis.sRem(ownerKey(owner), id);
        this.closeGuests(id);
    }

    watch(id: string, close: () => void): () => void {
        const callbacks = this.watchers.get(id) ?? new Set<() => void>();
        callbacks.add(close);
        this.watchers.set(id, callbacks);
        if (!this.timer) {
            this.timer = setInterval(() => {
                Promise.allSettled(
                    [...this.watchers.keys()].map(async (current) => {
                        try {
                            await this.assertActive(current);
                        } catch {
                            this.closeGuests(current);
                        }
                    }),
                ).catch(() => {
                    /* Individual checks fail closed above. */
                });
            }, 15000);
            this.timer.unref();
        }
        return () => {
            callbacks.delete(close);
            if (callbacks.size === 0) this.watchers.delete(id);
            if (this.watchers.size === 0) {
                clearInterval(this.timer);
                this.timer = undefined;
            }
        };
    }

    private closeGuests(id: string) {
        const callbacks = this.watchers.get(id);
        if (callbacks) for (const close of [...callbacks]) close();
    }
}
export const guestInvitationService = new GuestInvitationService();
