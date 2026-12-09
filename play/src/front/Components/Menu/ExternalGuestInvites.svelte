<script lang="ts">
    import { onMount, onDestroy } from "svelte";
    import { z } from "zod";
    import { LL } from "../../../i18n/i18n-svelte";
    import { localUserStore } from "../../Connection/LocalUserStore";
    import { connectionManager } from "../../Connection/ConnectionManager";
    import { axiosToPusher } from "../../Connection/AxiosUtils";
    import Button from "../UI/Button.svelte";

    const item = z.object({ id: z.string(), expiresAt: z.number() });
    const listResponse = z.object({ invitations: z.array(item) });
    const createdResponse = z.object({ url: z.string().url() });
    let invitations = $state<z.infer<typeof item>[]>([]);
    let available = $state(false);
    let busy = $state(false);
    let hours = $state(8);
    let link = $state("");
    let error = $state(false);
    let copied = $state(false);
    const controller = new AbortController();
    const options = () => ({
        headers: { Authorization: `Bearer ${localUserStore.getAuthToken() ?? ""}` },
        signal: controller.signal,
    });
    const room = () => connectionManager.currentRoom?.key;

    async function refresh() {
        const response = await axiosToPusher.get<unknown>("guest-invites", { ...options(), params: { room: room() } });
        if (!controller.signal.aborted) invitations = listResponse.parse(response.data).invitations;
    }
    onMount(() => {
        refresh()
            .then(() => {
                if (!controller.signal.aborted) available = true;
            })
            .catch(() => {
                /* Guests and non-editors cannot manage invitations. */
            });
    });
    onDestroy(() => controller.abort());

    async function create() {
        busy = true;
        error = false;
        copied = false;
        link = "";
        try {
            const response = await axiosToPusher.post<unknown>("guest-invites", { room: room(), hours }, options());
            if (controller.signal.aborted) return;
            link = createdResponse.parse(response.data).url;
            await refresh();
        } catch {
            if (!controller.signal.aborted) error = true;
        } finally {
            if (!controller.signal.aborted) busy = false;
        }
    }
    async function revoke(id: string) {
        busy = true;
        error = false;
        try {
            await axiosToPusher.delete(`guest-invites/${encodeURIComponent(id)}`, options());
            if (controller.signal.aborted) return;
            link = "";
            await refresh();
        } catch {
            if (!controller.signal.aborted) error = true;
        } finally {
            if (!controller.signal.aborted) busy = false;
        }
    }
    async function copy() {
        try {
            await navigator.clipboard.writeText(link);
            if (!controller.signal.aborted) copied = true;
        } catch {
            if (!controller.signal.aborted) error = true;
        }
    }
</script>

{#if available}
    <div class="mt-4 border-t border-gray-500 pt-4 flex flex-col gap-2">
        <h3>{$LL.menu.guestInvites.title()}</h3>
        <select
            bind:value={hours}
            aria-label={$LL.menu.guestInvites.title()}
            disabled={busy}
            class="text-black p-2 rounded"
        >
            {#each [1, 8, 24, 168] as duration (duration)}<option value={duration}>{duration} h</option>{/each}
        </select>
        <Button onclick={create} disabled={busy}>{$LL.menu.guestInvites.create()}</Button>
        {#if link}
            <input
                aria-label={$LL.menu.guestInvites.title()}
                readonly
                value={link}
                onclick={(event) => event.currentTarget.select()}
                class="text-black p-2 rounded w-full"
            />
            <Button onclick={copy}>{copied ? $LL.menu.invite.copied() : $LL.menu.invite.copy()}</Button>
        {/if}
        {#each invitations as invitation (invitation.id)}
            <div class="flex items-center justify-between gap-2">
                <time datetime={new Date(invitation.expiresAt).toISOString()}
                    >{new Date(invitation.expiresAt).toLocaleString()}</time
                >
                <Button onclick={() => revoke(invitation.id)} disabled={busy}>{$LL.menu.guestInvites.revoke()}</Button>
            </div>
        {/each}
        {#if error}<p role="alert">{$LL.menu.guestInvites.error()}</p>{/if}
    </div>
{/if}
