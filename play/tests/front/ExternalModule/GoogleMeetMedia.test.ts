// @vitest-environment jsdom
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { get, type Writable } from "svelte/store";
import { AvailabilityStatus } from "@workadventure/messages";
import { ExternalPresenceSync } from "../../../src/front/Connection/ExternalPresenceSync";
import { externalPhoneBusyStore } from "../../../src/front/Stores/ExternalPhoneStore";
import { externalMeetingActiveStore } from "../../../src/front/Stores/ExternalMeetingStore";
import { idleStore } from "../../../src/front/Stores/IdleStore";
import {
    availabilityStatusStore,
    mediaStreamConstraintsStore,
    requestedStatusStore,
    requestedCameraState,
    requestedMicrophoneState,
    inBackgroundSettingsStore,
} from "../../../src/front/Stores/MediaStore";
import { myCameraStore, myMicrophoneStore } from "../../../src/front/Stores/MyMediaStore";

// Supply browser storage independently of Node's optional localStorage global.
vi.hoisted(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
        clear: () => values.clear(),
    });
});
afterAll(() => {
    vi.unstubAllGlobals();
});

vi.mock("../../../src/front/Components/ActionBar/AvailabilityStatus/statusChanger", () => ({
    statusChanger: { allowNotificationSound: () => false },
}));
vi.mock("../../../src/front/Administration/AnalyticsClient", () => ({
    analyticsClient: { trackAdminEvent: vi.fn(), openTimedEvent: () => () => {} },
}));
vi.mock("../../../src/front/Administration/CurrentMeeting", () => ({ openTimedEventPerMeeting: () => () => {} }));
vi.mock("../../../src/front/Stores/PrivacyShutdownStore", async () => ({
    privacyShutdownStore: (await import("svelte/store")).writable(false),
}));
vi.mock("../../../src/front/Stores/PeerStore", async () => ({
    videoStreamElementsStore: (await import("svelte/store")).writable([]),
    screenShareStreamElementsStore: (await import("svelte/store")).writable([]),
}));

const { privacyShutdownStore } = await vi.importMock<{ privacyShutdownStore: Writable<boolean> }>(
    "../../../src/front/Stores/PrivacyShutdownStore",
);
const sync = new ExternalPresenceSync();

const previous = {
    camera: get(requestedCameraState),
    microphone: get(requestedMicrophoneState),
    myCamera: get(myCameraStore),
    myMicrophone: get(myMicrophoneStore),
    status: get(requestedStatusStore),
    background: get(inBackgroundSettingsStore),
};

afterEach(() => {
    sync.stop();
    idleStore.set(false);
    privacyShutdownStore.set(false);
    externalMeetingActiveStore.set(false);
    inBackgroundSettingsStore.set(previous.background);
    requestedStatusStore.set(previous.status);
    myCameraStore.set(previous.myCamera);
    myMicrophoneStore.set(previous.myMicrophone);
    if (previous.camera) requestedCameraState.enableWebcam();
    else requestedCameraState.disableWebcam();
    if (previous.microphone) requestedMicrophoneState.enableMicrophone();
    else requestedMicrophoneState.disableMicrophone();
});

describe("Google Meet media overlay", () => {
    it("releases both capture devices and restores the existing preferences, including background preview", () => {
        requestedCameraState.enableWebcam();
        requestedMicrophoneState.disableMicrophone();
        myCameraStore.set(true);
        myMicrophoneStore.set(true);
        requestedStatusStore.set(AvailabilityStatus.DO_NOT_DISTURB);
        inBackgroundSettingsStore.set(true);
        externalMeetingActiveStore.set(true);
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BUSY);
        expect(get(mediaStreamConstraintsStore)).toMatchObject({ audio: false, video: false });
        expect(get(requestedCameraState)).toBe(true);
        expect(get(requestedMicrophoneState)).toBe(false);
        externalMeetingActiveStore.set(false);
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.DO_NOT_DISTURB);
        expect(get(requestedCameraState)).toBe(true);
        expect(get(requestedMicrophoneState)).toBe(false);
    });
});

// Device/UI orchestration cycles back into MediaStore; keep the real constraint derivation under test.
vi.mock("../../../src/front/WebRtc/MediaManager", () => ({ mediaManager: {} }));
vi.mock("../../../src/front/Stores/HelpSettingsStore", () => ({ hideHelpCameraSettings: vi.fn() }));
vi.mock("../../../src/front/Stores/IsStreamingStore", async () => {
    const { writable } = await import("svelte/store");
    return { isLiveStreamingAudioStore: writable(false), isLiveStreamingStore: writable(false) };
});

describe("phone presence over the existing WebSocket", () => {
    it("keeps phone presence above idle and restores idle with both devices off after the call", () => {
        requestedStatusStore.set(null);
        requestedCameraState.enableWebcam();
        requestedMicrophoneState.enableMicrophone();
        myCameraStore.set(true);
        myMicrophoneStore.set(true);
        idleStore.set(true);
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.IDLE);
        sync.apply({ status: "BUSY" });
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BACK_IN_A_MOMENT);
        expect(get(mediaStreamConstraintsStore)).toMatchObject({ audio: false, video: false });
        sync.apply({ status: "ONLINE" });
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.IDLE);
        expect(get(mediaStreamConstraintsStore)).toMatchObject({ audio: false, video: false });
        expect(get(requestedCameraState)).toBe(true);
        expect(get(requestedMicrophoneState)).toBe(true);
    });
    it("overlays the phone status without saving it as a manual preference", () => {
        requestedStatusStore.set(null);
        sync.apply({ status: "BUSY" });
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BACK_IN_A_MOMENT);
        expect(get(requestedStatusStore)).toBeNull();
        sync.apply({ status: "ONLINE" });
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.ONLINE);
    });
    it("prioritizes the phone while preserving manual DND and the latest preference for call end", () => {
        requestedStatusStore.set(AvailabilityStatus.DO_NOT_DISTURB);
        sync.apply({ status: "BUSY" });
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BACK_IN_A_MOMENT);
        expect(get(requestedStatusStore)).toBe(AvailabilityStatus.DO_NOT_DISTURB);
        sync.apply({ status: "ONLINE" });
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.DO_NOT_DISTURB);
        sync.apply({ status: "BUSY" });
        requestedStatusStore.set(null);
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BACK_IN_A_MOMENT);
        requestedStatusStore.set(AvailabilityStatus.BUSY);
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BACK_IN_A_MOMENT);
        sync.apply({ status: "ONLINE" });
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BUSY);
    });
    it("treats unknown phone data conservatively and releases only its overlay on disconnect", () => {
        requestedStatusStore.set(null);
        sync.apply({ status: "UNKNOWN" });
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BACK_IN_A_MOMENT);
        sync.stop();
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.ONLINE);
        requestedStatusStore.set(AvailabilityStatus.BACK_IN_A_MOMENT);
        sync.apply({ status: "ONLINE" });
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BACK_IN_A_MOMENT);
    });
    it.each(["BUSY", "UNKNOWN"])(
        "prioritizes %s phone presence over orange busy and away, then restores them",
        (status) => {
            requestedStatusStore.set(AvailabilityStatus.BUSY);
            expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BUSY);
            sync.apply({ status });
            expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BACK_IN_A_MOMENT);
            expect(get(requestedStatusStore)).toBe(AvailabilityStatus.BUSY);
            sync.apply({ status: "ONLINE" });
            expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BUSY);

            requestedStatusStore.set(null);
            privacyShutdownStore.set(true);
            expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.AWAY);
            sync.apply({ status });
            expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BACK_IN_A_MOMENT);
            sync.apply({ status: "ONLINE" });
            expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.AWAY);
        },
    );
    it("prioritizes phone presence over an orange external meeting and restores that meeting on call end", () => {
        requestedStatusStore.set(null);
        externalMeetingActiveStore.set(true);
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BUSY);
        sync.apply({ status: "BUSY" });
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BACK_IN_A_MOMENT);
        sync.apply({ status: "ONLINE" });
        expect(get(availabilityStatusStore)).toBe(AvailabilityStatus.BUSY);
    });
    it("ignores malformed events", () => {
        sync.stop();
        for (const value of [null, {}, { status: "invalid" }]) sync.apply(value);
        expect(get(externalPhoneBusyStore)).toBe(false);
    });
});
