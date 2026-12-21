// @vitest-environment jsdom
// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { localUserStore } from "../../../src/front/Connection/LocalUserStore";

const token = (claims: object) => `header.${btoa(JSON.stringify(claims))}.signature`;
afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localUserStore.setAuthToken(null);
});

describe("guest authentication storage", () => {
    it("keeps guest access in the current tab and preserves the existing Cloudron token", () => {
        const member = token({ accessToken: "member-access" });
        const guest = token({ guestInvitationId: "invitation" });
        localUserStore.setAuthToken(member);
        localUserStore.setAuthToken(guest);
        expect(localUserStore.getAuthToken()).toBe(guest);
        expect(localUserStore.isLogged()).toBe(false);
        expect(localStorage.getItem("authToken")).toBe(member);
        expect(sessionStorage.getItem("guestAuthToken")).toBe(guest);
        localUserStore.setAuthToken(null);
        expect(localUserStore.getAuthToken()).toBe(member);
        expect(sessionStorage.getItem("guestAuthToken")).toBeNull();
    });
    it("clears the guest override when a member signs in", () => {
        localUserStore.setAuthToken(token({ guestInvitationId: "invitation" }));
        const member = token({ accessToken: "member-access" });
        localUserStore.setAuthToken(member);
        expect(localUserStore.getAuthToken()).toBe(member);
        expect(localUserStore.isLogged()).toBe(true);
        expect(sessionStorage.getItem("guestAuthToken")).toBeNull();
    });
});
