import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ICreateClientOpts } from "matrix-js-sdk";
import { createClient as createSdkClient, HttpApiEvent, MatrixError } from "matrix-js-sdk";
import type { SecretStorageKeyDescriptionAesV1 } from "matrix-js-sdk/lib/secret-storage";
import type { MatrixClientWrapperInterface, MatrixLocalUserStore } from "../MatrixClientWrapper";
import { InvalidLoginTokenError, MatrixClientWrapper, MissingMatrixCredentialsError } from "../MatrixClientWrapper";
import { matrixSecurity } from "../MatrixSecurity";
import { modals } from "@wa-modals";

// @vitest-environment jsdom
vi.mock("../AccessSecretStorageDialog.svelte", () => {
    return { default: {} };
});

vi.mock("../CreateRecoveryKeyDialog.svelte", () => {
    return { default: {} };
});
vi.mock("../InteractiveAuthDialog.svelte", () => {
    return { default: {} };
});

vi.mock("../../../Stores/ChatStore.ts", () => {
    return {};
});

vi.mock("@wa-modals", () => {
    return {
        modals: {
            open: vi.fn(),
        },
    };
});

describe("MatrixClientWrapper", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        matrixSecurity.shouldDisplayModal = false;
    });
    const basicMockClient = {
        clearStores: vi.fn(),
        getUser: vi.fn().mockReturnValue({
            displayName: null,
        }),
        setDisplayName: vi.fn(),
    };

    const basicLocalUserStoreMock: MatrixLocalUserStore = {
        getLocalUser: vi.fn().mockReturnValue(null),
        getMatrixDeviceId: vi.fn().mockReturnValue(null),
        getMatrixAccessToken: vi.fn().mockReturnValue(null),
        getMatrixRefreshToken: vi.fn().mockReturnValue(null),
        getMatrixUserId: vi.fn().mockReturnValue(null),
        getMatrixStoresNeedClearing: vi.fn().mockReturnValue(false),
        setMatrixStoresNeedClearing: vi.fn(),
        getMatrixSessionOwner: vi.fn().mockReturnValue(null),
        setMatrixSessionOwner: vi.fn(),
        clearMatrixSession: vi.fn(),
        setMatrixDeviceId: vi.fn(),
        setMatrixUserId: vi.fn(),
        setMatrixAccessToken: vi.fn(),
        setMatrixRefreshToken: vi.fn(),
        setMatrixAccessTokenExpireDate: vi.fn(),
        getName: vi.fn().mockReturnValue(null),
    };

    describe("initMatrixClient", () => {
        it("should throw a error when localUserStore uuid is undefined or null", async () => {
            const createClient = vi.fn().mockReturnValue(basicMockClient);

            const matrixBaseURL = "baseUrl";

            const matrixClientWrapperInstance: MatrixClientWrapperInterface = new MatrixClientWrapper(
                matrixBaseURL,
                basicLocalUserStoreMock,
                createClient,
            );

            await expect(matrixClientWrapperInstance.initMatrixClient()).rejects.toThrow();
        });

        it("should throw a error when matrix access token is null", async () => {
            const createClient = vi.fn().mockReturnValue(basicMockClient);

            const matrixBaseURL = "testUrl";

            const localUserStoreMock: MatrixLocalUserStore = {
                ...basicLocalUserStoreMock,
                getLocalUser: vi.fn().mockReturnValue({
                    uuid: "myUuid",
                    email: "",
                    isMatrixRegistered: false,
                    matrixUserId: "",
                }),
                getMatrixAccessToken: vi.fn().mockReturnValue(null),
            };

            const matrixClientWrapperInstance: MatrixClientWrapperInterface = new MatrixClientWrapper(
                matrixBaseURL,
                localUserStoreMock,
                createClient,
            );

            await expect(matrixClientWrapperInstance.initMatrixClient()).rejects.toThrow(
                "Unable to connect to matrix, access token is null",
            );
            // A missing session must be typed so the UI can offer the "reconnect" prompt.
            await expect(matrixClientWrapperInstance.initMatrixClient()).rejects.toBeInstanceOf(
                MissingMatrixCredentialsError,
            );
        });
        it("should throw a error when matrixUserId is null", async () => {
            const createClient = vi.fn().mockReturnValue(basicMockClient);

            const matrixBaseURL = "testUrl";

            const localUserStoreMock: MatrixLocalUserStore = {
                ...basicLocalUserStoreMock,
                getLocalUser: vi.fn().mockReturnValue({
                    uuid: "myUuid",
                    email: "",
                    isMatrixRegistered: false,
                    matrixUserId: "",
                }),
                getMatrixAccessToken: vi.fn().mockReturnValue("accessToken"),
                getMatrixUserId: vi.fn().mockReturnValue(null),
            };

            const matrixClientWrapperInstance: MatrixClientWrapperInterface = new MatrixClientWrapper(
                matrixBaseURL,
                localUserStoreMock,
                createClient,
            );

            // matrixClientWrapperInstance.initMatrixClient()
            await expect(matrixClientWrapperInstance.initMatrixClient()).rejects.toThrow(
                "Unable to connect to matrix, matrixUserId is null",
            );
        });

        it("should throw a error when matrixDeviceId is null", async () => {
            const createClient = vi.fn().mockReturnValue(basicMockClient);

            const matrixBaseURL = "testUrl";

            const localUserStoreMock: MatrixLocalUserStore = {
                ...basicLocalUserStoreMock,
                getLocalUser: vi.fn().mockReturnValue({
                    uuid: "myUuid",
                    email: "",
                    isMatrixRegistered: false,
                    matrixUserId: "",
                }),
                getMatrixAccessToken: vi.fn().mockReturnValue("accessToken"),
                getMatrixUserId: vi.fn().mockReturnValue("matrixUserId"),
                getMatrixDeviceId: vi.fn().mockReturnValue(null),
            };

            const matrixClientWrapperInstance: MatrixClientWrapperInterface = new MatrixClientWrapper(
                matrixBaseURL,
                localUserStoreMock,
                createClient,
            );

            // matrixClientWrapperInstance.initMatrixClient()
            await expect(matrixClientWrapperInstance.initMatrixClient()).rejects.toThrow(
                "Unable to connect to matrix, matrixDeviceId is null",
            );
        });

        it("should clear the stores left by the previous Matrix user, once", async () => {
            const spyClearStore = vi.fn();

            const mockClient = {
                ...basicMockClient,
                clearStores: spyClearStore,
            };

            const createClient = vi.fn().mockReturnValue(mockClient);

            const matrixBaseURL = "testUrl";

            const localUserStoreMock: MatrixLocalUserStore = {
                ...basicLocalUserStoreMock,
                getMatrixUserId: vi.fn().mockReturnValue("userID"),
                getMatrixAccessToken: vi.fn().mockReturnValue("accessToken"),
                getMatrixStoresNeedClearing: vi.fn().mockReturnValue(true),
                getLocalUser: vi.fn().mockReturnValue({
                    uuid: "myUuid",
                    email: "",
                    isMatrixRegistered: false,
                    matrixUserId: "matrixIdFromLocalUser",
                }),
                getMatrixDeviceId: vi.fn().mockReturnValue("deviceID"),
            };

            // eslint-disable-next-line
            vi.spyOn(MatrixClientWrapper.prototype as any, "matrixWebClientStore").mockReturnValue({});

            const matrixClientWrapperInstance: MatrixClientWrapperInterface = new MatrixClientWrapper(
                matrixBaseURL,
                localUserStoreMock,
                createClient,
            );

            await matrixClientWrapperInstance.initMatrixClient();
            expect(spyClearStore).toHaveBeenCalledOnce();
            // eslint-disable-next-line
            expect(localUserStoreMock.setMatrixStoresNeedClearing).toHaveBeenCalledWith(false);
        });
        it("should create the client with the stored session", async () => {
            const userId = "Alice";
            const accessToken = "accessToken";
            const refreshToken = "refreshToken";
            const deviceId = "deviceId";
            const matrixBaseURL = "testUrl";

            const createClient = vi.fn().mockReturnValue(basicMockClient);

            const localUserStoreMock: MatrixLocalUserStore = {
                ...basicLocalUserStoreMock,
                getLocalUser: vi.fn().mockReturnValue({
                    uuid: "myUuid",
                    email: "",
                    isMatrixRegistered: false,
                    matrixUserId: "",
                }),
                getMatrixAccessToken: vi.fn().mockReturnValue(accessToken),
                getMatrixRefreshToken: vi.fn().mockReturnValue(refreshToken),
                getMatrixUserId: vi.fn().mockReturnValue(userId),
                getMatrixDeviceId: vi.fn().mockReturnValue(deviceId),
            };
            const matrixClientWrapperInstance: MatrixClientWrapperInterface = new MatrixClientWrapper(
                matrixBaseURL,
                localUserStoreMock,
                createClient,
            );

            await matrixClientWrapperInstance.initMatrixClient();

            expect(createClient).toHaveBeenCalledOnce();

            const createClientArg: ICreateClientOpts = createClient.mock.calls[0][0] as ICreateClientOpts;

            expect(createClientArg.baseUrl).toBe(matrixBaseURL);
            expect(createClientArg.deviceId).toBe(deviceId);
            expect(createClientArg.userId).toBe(userId);
            expect(createClientArg.accessToken).toBe(accessToken);
            expect(createClientArg.refreshToken).toBe(refreshToken);
            expect(createClientArg.cryptoCallbacks?.getSecretStorageKey).toBeDefined();
            expect(createClientArg.cryptoCallbacks?.cacheSecretStorageKey).toBeDefined();
        });

        it("should deduplicate concurrent secret storage key requests", async () => {
            matrixSecurity.shouldDisplayModal = true;

            const userId = "Alice";
            const accessToken = "accessToken";
            const refreshToken = "refreshToken";
            const deviceId = "deviceId";
            const matrixBaseURL = "testUrl";
            const secretStorageKeyId = "secretStorageKeyId";
            const secretStorageKey = new Uint8Array([1, 2, 3]);

            const mockClient = {
                ...basicMockClient,
                clearStores: vi.fn(),
                secretStorage: {
                    getDefaultKeyId: vi.fn().mockResolvedValue(secretStorageKeyId),
                },
            };

            const createClient = vi.fn().mockReturnValue(mockClient);
            const localUserStoreMock: MatrixLocalUserStore = {
                ...basicLocalUserStoreMock,
                getLocalUser: vi.fn().mockReturnValue({
                    uuid: "myUuid",
                    email: "",
                    isMatrixRegistered: true,
                    matrixUserId: userId,
                }),
                getMatrixAccessToken: vi.fn().mockReturnValue(accessToken),
                getMatrixRefreshToken: vi.fn().mockReturnValue(refreshToken),
                getMatrixUserId: vi.fn().mockReturnValue(userId),
                getMatrixDeviceId: vi.fn().mockReturnValue(deviceId),
            };

            // eslint-disable-next-line
            vi.spyOn(MatrixClientWrapper.prototype as any, "matrixWebClientStore").mockReturnValue({});

            const matrixClientWrapperInstance: MatrixClientWrapperInterface = new MatrixClientWrapper(
                matrixBaseURL,
                localUserStoreMock,
                createClient,
            );

            await matrixClientWrapperInstance.initMatrixClient();

            const lastCreateClientArg: ICreateClientOpts = createClient.mock.calls[0][0] as ICreateClientOpts;
            const getSecretStorageKey = lastCreateClientArg.cryptoCallbacks?.getSecretStorageKey;
            if (!getSecretStorageKey) {
                throw new Error("getSecretStorageKey callback is missing");
            }

            const keyRequest: { keys: Record<string, SecretStorageKeyDescriptionAesV1> } = {
                keys: {
                    [secretStorageKeyId]: {
                        algorithm: "m.secret_storage.v1.aes-hmac-sha2",
                        iv: "",
                        mac: "",
                        name: "",
                        passphrase: {
                            algorithm: "m.pbkdf2",
                            iterations: 1,
                            salt: "",
                        },
                    },
                },
            };

            const firstRequest = getSecretStorageKey(keyRequest, "m.cross_signing.master");
            const secondRequest = getSecretStorageKey(keyRequest, "m.cross_signing.master");

            await vi.waitFor(() => expect(modals.open).toHaveBeenCalledOnce());

            const openModalProps = vi.mocked(modals.open).mock.calls[0][1] as {
                onClose: (key: Uint8Array | null) => void;
            };
            openModalProps.onClose(secretStorageKey);

            await expect(firstRequest).resolves.toEqual([secretStorageKeyId, secretStorageKey]);
            await expect(secondRequest).resolves.toEqual([secretStorageKeyId, secretStorageKey]);
        });
    });

    describe("token renewal", () => {
        function renewableSession() {
            let accessToken = "expired-token";
            let refreshToken: string | null = "refresh-token";
            return {
                ...basicLocalUserStoreMock,
                getLocalUser: vi.fn().mockReturnValue({ uuid: "wa-alice" }),
                getMatrixSessionOwner: vi.fn().mockReturnValue("wa-alice"),
                getMatrixUserId: vi.fn().mockReturnValue("@alice:example.org"),
                getMatrixDeviceId: vi.fn().mockReturnValue("VERIFIED_DEVICE"),
                clearMatrixSession: vi.fn(),
                setMatrixDeviceId: vi.fn(),
                setMatrixAccessTokenExpireDate: vi.fn(),
                getMatrixAccessToken: () => accessToken,
                getMatrixRefreshToken: () => refreshToken,
                setMatrixAccessToken: vi.fn((value: string) => {
                    accessToken = value;
                }),
                setMatrixRefreshToken: vi.fn((value: string | null) => {
                    refreshToken = value;
                }),
            } satisfies MatrixLocalUserStore;
        }

        function requestUrl(input: RequestInfo | URL): string {
            return typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        }

        function homeserver(onRefresh?: () => Response | Promise<Response>) {
            return vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
                const url = requestUrl(input);
                if (url.endsWith("/refresh")) {
                    expect(JSON.parse(init?.body as string)).toEqual({ refresh_token: "refresh-token" });
                    if (onRefresh) return onRefresh();
                    return new Response(
                        JSON.stringify({
                            access_token: "renewed-token",
                            refresh_token: "rotated-refresh",
                            expires_in_ms: 60_000,
                        }),
                        { status: 200 },
                    );
                }
                expect(url).toContain("/account/whoami");
                if (new Headers(init?.headers).get("Authorization") === "Bearer expired-token") {
                    return new Response(JSON.stringify({ errcode: "M_UNKNOWN_TOKEN", error: "Expired" }), {
                        status: 401,
                        headers: { "Content-Type": "application/json" },
                    });
                }
                return new Response(JSON.stringify({ user_id: "@alice:example.org", device_id: "VERIFIED_DEVICE" }), {
                    status: 200,
                });
            });
        }

        it("renews an expired session after reopening and persists the rotated tokens for the next reopen", async () => {
            const store = renewableSession();
            const fetchFn = homeserver();
            const createClient = (opts: ICreateClientOpts) => createSdkClient({ ...opts, fetchFn });
            const client = await new MatrixClientWrapper(
                "https://matrix.example.org",
                store,
                createClient,
            ).initMatrixClient();

            await expect(client.whoami()).resolves.toMatchObject({ device_id: "VERIFIED_DEVICE" });
            expect(store.getMatrixAccessToken()).toBe("renewed-token");
            expect(store.getMatrixRefreshToken()).toBe("rotated-refresh");
            expect(store.clearMatrixSession).not.toHaveBeenCalled();
            expect(store.setMatrixAccessTokenExpireDate).toHaveBeenCalledWith(expect.any(Date));

            const reopened = await new MatrixClientWrapper(
                "https://matrix.example.org",
                store,
                createClient,
            ).initMatrixClient();
            await expect(reopened.whoami()).resolves.toMatchObject({ device_id: "VERIFIED_DEVICE" });
            expect(fetchFn.mock.calls.filter(([url]) => requestUrl(url).endsWith("/refresh"))).toHaveLength(1);
        });

        it("shares one rotating refresh across concurrent requests", async () => {
            const store = renewableSession();
            let completeRefresh: (response: Response) => void = () => {
                throw new Error("Refresh not started");
            };
            const refresh = new Promise<Response>((resolve) => {
                completeRefresh = resolve;
            });
            const fetchFn = homeserver(() => refresh);
            const createClient = (opts: ICreateClientOpts) => createSdkClient({ ...opts, fetchFn });
            const client = await new MatrixClientWrapper(
                "https://matrix.example.org",
                store,
                createClient,
            ).initMatrixClient();
            const requests = [client.whoami(), client.whoami(), client.whoami()];
            await vi.waitFor(() =>
                expect(fetchFn.mock.calls.filter(([url]) => requestUrl(url).endsWith("/refresh"))).toHaveLength(1),
            );
            completeRefresh(
                new Response(
                    JSON.stringify({
                        access_token: "renewed-token",
                        refresh_token: "rotated-refresh",
                        expires_in_ms: 60_000,
                    }),
                ),
            );
            const identities = await Promise.all(requests);
            expect(identities.every((identity) => identity.device_id === "VERIFIED_DEVICE")).toBe(true);
            expect(fetchFn.mock.calls.filter(([url]) => requestUrl(url).endsWith("/refresh"))).toHaveLength(1);
            expect(store.getMatrixRefreshToken()).toBe("rotated-refresh");
            expect(store.setMatrixAccessToken).toHaveBeenCalledOnce();
        });

        it("retries a transient refresh failure on the next request without losing the device", async () => {
            const store = renewableSession();
            let attempts = 0;
            const fetchFn = homeserver(() => {
                if (++attempts === 1) throw new TypeError("Network temporarily unavailable");
                return new Response(
                    JSON.stringify({
                        access_token: "renewed-token",
                        refresh_token: "rotated-refresh",
                        expires_in_ms: 60_000,
                    }),
                );
            });
            const createClient = (opts: ICreateClientOpts) => createSdkClient({ ...opts, fetchFn });
            const client = await new MatrixClientWrapper(
                "https://matrix.example.org",
                store,
                createClient,
            ).initMatrixClient();
            const loggedOut = vi.fn();
            client.on(HttpApiEvent.SessionLoggedOut, loggedOut);
            try {
                await expect(client.whoami()).rejects.toThrow();
                await expect(client.whoami()).resolves.toMatchObject({ device_id: "VERIFIED_DEVICE" });
                expect(attempts).toBe(2);
                expect(loggedOut).not.toHaveBeenCalled();
                expect(store.clearMatrixSession).not.toHaveBeenCalled();
            } finally {
                client.off(HttpApiEvent.SessionLoggedOut, loggedOut);
            }
        });

        it("renews before validating an existing session on SSO return instead of replacing its device", async () => {
            const store = renewableSession();
            const fetchFn = homeserver();
            const createClient = (opts: ICreateClientOpts) => createSdkClient({ ...opts, fetchFn });

            await new MatrixClientWrapper(
                "https://matrix.example.org",
                store,
                createClient,
            ).resumeSessionOrExchangeLoginToken("unused-sso-token");

            expect(store.getMatrixAccessToken()).toBe("renewed-token");
            expect(store.clearMatrixSession).not.toHaveBeenCalled();
            expect(store.setMatrixDeviceId).not.toHaveBeenCalled();
        });

        it.each(["network", "rate-limit", "server-error", "revoked", "changed-owner"])(
            "does not overwrite credentials after a renewal failure: %s",
            async (reason) => {
                const store = renewableSession();
                const fetchFn = homeserver(() => {
                    if (reason === "network") throw new TypeError("Failed to fetch");
                    if (reason === "changed-owner") {
                        store.getMatrixSessionOwner.mockReturnValue("wa-bob");
                        return new Response(
                            JSON.stringify({
                                access_token: "stale-result",
                                refresh_token: "stale-refresh",
                                expires_in_ms: 60_000,
                            }),
                        );
                    }
                    return new Response(
                        JSON.stringify({
                            errcode:
                                reason === "revoked"
                                    ? "M_UNKNOWN_TOKEN"
                                    : reason === "rate-limit"
                                      ? "M_LIMIT_EXCEEDED"
                                      : "M_UNKNOWN",
                            error: "Renewal failed",
                        }),
                        {
                            status: reason === "revoked" ? 401 : reason === "rate-limit" ? 429 : 503,
                            headers: { "Content-Type": "application/json" },
                        },
                    );
                });
                const createClient = (opts: ICreateClientOpts) => createSdkClient({ ...opts, fetchFn });
                const client = await new MatrixClientWrapper(
                    "https://matrix.example.org",
                    store,
                    createClient,
                ).initMatrixClient();
                const loggedOut = vi.fn();
                client.on(HttpApiEvent.SessionLoggedOut, loggedOut);
                try {
                    await expect(client.whoami()).rejects.toThrow();
                    expect(store.getMatrixAccessToken()).toBe("expired-token");
                    expect(store.getMatrixRefreshToken()).toBe("refresh-token");
                    expect(store.setMatrixAccessToken).not.toHaveBeenCalled();
                    expect(loggedOut).toHaveBeenCalledTimes(reason === "revoked" ? 1 : 0);
                } finally {
                    client.off(HttpApiEvent.SessionLoggedOut, loggedOut);
                }
            },
        );
    });

    describe("resumeSessionOrExchangeLoginToken", () => {
        const storedUser = "@alice:example.org";
        const storedDevice = "VERIFIED_DEVICE";
        const loginResponse = { user_id: storedUser, access_token: "new-token", device_id: "NEW_DEVICE" };

        function storedSession() {
            return {
                ...basicLocalUserStoreMock,
                getLocalUser: vi.fn().mockReturnValue({ uuid: "wa-alice" }),
                getMatrixSessionOwner: vi.fn().mockReturnValue("wa-alice"),
                getMatrixUserId: vi.fn().mockReturnValue(storedUser),
                getMatrixDeviceId: vi.fn().mockReturnValue(storedDevice),
                getMatrixAccessToken: vi.fn().mockReturnValue("stored-token"),
                getMatrixStoresNeedClearing: vi.fn().mockReturnValue(false),
                clearMatrixSession: vi.fn(),
                setMatrixDeviceId: vi.fn(),
                setMatrixAccessToken: vi.fn(),
                setMatrixStoresNeedClearing: vi.fn(),
            } satisfies MatrixLocalUserStore;
        }

        it("keeps a valid device and its crypto stores without exchanging a fresh SSO token", async () => {
            const store = storedSession();
            const whoami = vi.fn().mockResolvedValue({ user_id: storedUser, device_id: storedDevice });
            const loginRequest = vi.fn();
            const createClient = vi.fn().mockReturnValue({ whoami, loginRequest });

            await new MatrixClientWrapper(
                "https://matrix.example.org",
                store,
                createClient,
            ).resumeSessionOrExchangeLoginToken("fresh-sso-token");

            expect(createClient).toHaveBeenCalledWith({
                baseUrl: "https://matrix.example.org",
                accessToken: "stored-token",
                localTimeoutMs: 10_000,
                fetchFn: expect.any(Function),
            });
            expect(whoami).toHaveBeenCalledOnce();
            expect(loginRequest).not.toHaveBeenCalled();
            expect(store.clearMatrixSession).not.toHaveBeenCalled();
            expect(store.setMatrixDeviceId).not.toHaveBeenCalled();
            expect(store.setMatrixAccessToken).not.toHaveBeenCalled();
            expect(store.setMatrixStoresNeedClearing).not.toHaveBeenCalled();
        });

        it.each(["someone-else", null])("does not reuse a session whose owner is %s", async (owner) => {
            const store = { ...storedSession(), getMatrixSessionOwner: vi.fn().mockReturnValue(owner) };
            const whoami = vi.fn();
            const loginRequest = vi.fn().mockResolvedValue(loginResponse);
            const createClient = vi.fn().mockReturnValue({ whoami, loginRequest });

            await new MatrixClientWrapper("testUrl", store, createClient).resumeSessionOrExchangeLoginToken("fresh");

            expect(whoami).not.toHaveBeenCalled();
            expect(loginRequest).toHaveBeenCalledOnce();
            expect(store.setMatrixDeviceId).toHaveBeenCalledWith("NEW_DEVICE", storedUser);
        });

        it.each(["missing-token", "missing-device", "pending-cleanup"])("creates a session with %s", async (reason) => {
            const store = storedSession();
            if (reason === "missing-token") store.getMatrixAccessToken.mockReturnValue(null);
            if (reason === "missing-device") store.getMatrixDeviceId.mockReturnValue(null);
            if (reason === "pending-cleanup") store.getMatrixStoresNeedClearing.mockReturnValue(true);
            const whoami = vi.fn();
            const loginRequest = vi.fn().mockResolvedValue(loginResponse);

            await new MatrixClientWrapper(
                "testUrl",
                store,
                vi.fn().mockReturnValue({ whoami, loginRequest }),
            ).resumeSessionOrExchangeLoginToken("fresh");

            expect(whoami).not.toHaveBeenCalled();
            expect(loginRequest).toHaveBeenCalledOnce();
        });

        it.each(["M_UNKNOWN_TOKEN", "M_MISSING_TOKEN"])("replaces a session rejected with %s", async (errcode) => {
            const store = storedSession();
            const whoami = vi.fn().mockRejectedValue(new MatrixError({ errcode, error: "Rejected" }, 401));
            const loginRequest = vi.fn().mockResolvedValue(loginResponse);

            await new MatrixClientWrapper(
                "testUrl",
                store,
                vi.fn().mockReturnValue({ whoami, loginRequest }),
            ).resumeSessionOrExchangeLoginToken("fresh");

            expect(store.clearMatrixSession).toHaveBeenCalledOnce();
            expect(loginRequest).toHaveBeenCalledOnce();
        });

        it.each([
            { user_id: "@bob:example.org", device_id: storedDevice },
            { user_id: storedUser, device_id: "OTHER_DEVICE" },
            { user_id: storedUser },
        ])("does not trust an inconsistent session: %j", async (identity) => {
            const store = storedSession();
            const whoami = vi.fn().mockResolvedValue(identity);
            const loginRequest = vi.fn().mockResolvedValue(loginResponse);

            await new MatrixClientWrapper(
                "testUrl",
                store,
                vi.fn().mockReturnValue({ whoami, loginRequest }),
            ).resumeSessionOrExchangeLoginToken("fresh");

            expect(store.clearMatrixSession).toHaveBeenCalledOnce();
            expect(loginRequest).toHaveBeenCalledOnce();
        });

        it.each([
            new TypeError("Failed to fetch"),
            new MatrixError({ errcode: "M_LIMIT_EXCEEDED", error: "Try later" }, 429),
        ])("does not replace a device on a transient validation failure: %s", async (error) => {
            const store = storedSession();
            const whoami = vi.fn().mockRejectedValue(error);
            const loginRequest = vi.fn();

            await expect(
                new MatrixClientWrapper(
                    "testUrl",
                    store,
                    vi.fn().mockReturnValue({ whoami, loginRequest }),
                ).resumeSessionOrExchangeLoginToken("fresh"),
            ).rejects.toBe(error);

            expect(store.clearMatrixSession).not.toHaveBeenCalled();
            expect(loginRequest).not.toHaveBeenCalled();
        });
    });

    describe("exchangeLoginToken", () => {
        /* eslint-disable @typescript-eslint/unbound-method */
        const loginResponse = {
            user_id: "@alice:example.org",
            access_token: "accessToken",
            refresh_token: "refreshToken",
            expires_in_ms: 60_000,
            device_id: "DEVICE",
        };

        it("should store the session the homeserver returns, and flag the stores of the previous user", async () => {
            const loginRequest = vi.fn().mockResolvedValue(loginResponse);
            const createClient = vi.fn().mockReturnValue({ loginRequest });
            const localUserStoreMock: MatrixLocalUserStore = {
                ...basicLocalUserStoreMock,
                getMatrixUserId: vi.fn().mockReturnValue("@previous:example.org"),
            };

            await new MatrixClientWrapper("testUrl", localUserStoreMock, createClient).exchangeLoginToken("LoginToken");

            expect(loginRequest).toHaveBeenCalledWith({
                type: "m.login.token",
                token: "LoginToken",
                refresh_token: true,
                initial_device_display_name: "WorkAdventure",
            });
            expect(localUserStoreMock.setMatrixUserId).toHaveBeenCalledWith("@alice:example.org");
            expect(localUserStoreMock.setMatrixAccessToken).toHaveBeenCalledWith("accessToken");
            expect(localUserStoreMock.setMatrixRefreshToken).toHaveBeenCalledWith("refreshToken");
            expect(localUserStoreMock.setMatrixDeviceId).toHaveBeenCalledWith("DEVICE", "@alice:example.org");
            expect(localUserStoreMock.setMatrixAccessTokenExpireDate).toHaveBeenCalledOnce();
            // Another Matrix user used this browser before: the chat must clear the stores before it connects.
            expect(localUserStoreMock.setMatrixStoresNeedClearing).toHaveBeenCalledWith(true);
        });

        it("should keep the stores when the same Matrix user logs in again", async () => {
            const createClient = vi.fn().mockReturnValue({ loginRequest: vi.fn().mockResolvedValue(loginResponse) });
            const localUserStoreMock: MatrixLocalUserStore = {
                ...basicLocalUserStoreMock,
                getMatrixUserId: vi.fn().mockReturnValue("@alice:example.org"),
            };

            await new MatrixClientWrapper("testUrl", localUserStoreMock, createClient).exchangeLoginToken("LoginToken");

            expect(localUserStoreMock.setMatrixStoresNeedClearing).not.toHaveBeenCalled();
        });

        it("should give up at once when the homeserver refuses the token", async () => {
            const loginRequest = vi
                .fn()
                .mockRejectedValue(new MatrixError({ errcode: "M_FORBIDDEN", error: "Invalid login token" }, 403));
            const createClient = vi.fn().mockReturnValue({ loginRequest });

            await expect(
                new MatrixClientWrapper("testUrl", basicLocalUserStoreMock, createClient).exchangeLoginToken(
                    "LoginToken",
                    [0, 0],
                ),
            ).rejects.toBeInstanceOf(InvalidLoginTokenError);

            expect(loginRequest).toHaveBeenCalledOnce();
            expect(basicLocalUserStoreMock.setMatrixAccessToken).not.toHaveBeenCalled();
        });

        it("should retry when the homeserver does not answer", async () => {
            const loginRequest = vi
                .fn()
                .mockRejectedValueOnce(new TypeError("Failed to fetch"))
                .mockResolvedValueOnce(loginResponse);
            const createClient = vi.fn().mockReturnValue({ loginRequest });

            await new MatrixClientWrapper("testUrl", basicLocalUserStoreMock, createClient).exchangeLoginToken(
                "LoginToken",
                [0, 0],
            );

            expect(loginRequest).toHaveBeenCalledTimes(2);
            expect(basicLocalUserStoreMock.setMatrixAccessToken).toHaveBeenCalledWith("accessToken");
        });

        it("should fail with the last error once the retries are spent", async () => {
            const loginRequest = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
            const createClient = vi.fn().mockReturnValue({ loginRequest });

            await expect(
                new MatrixClientWrapper("testUrl", basicLocalUserStoreMock, createClient).exchangeLoginToken(
                    "LoginToken",
                    [0, 0],
                ),
            ).rejects.toThrow("Failed to fetch");

            expect(loginRequest).toHaveBeenCalledTimes(3);
        });

        it("should record which WorkAdventure user opened the session", async () => {
            const createClient = vi.fn().mockReturnValue({ loginRequest: vi.fn().mockResolvedValue(loginResponse) });
            const localUserStoreMock: MatrixLocalUserStore = {
                ...basicLocalUserStoreMock,
                getLocalUser: vi.fn().mockReturnValue({ uuid: "bob" }),
                setMatrixSessionOwner: vi.fn(),
            };

            await new MatrixClientWrapper("testUrl", localUserStoreMock, createClient).exchangeLoginToken("LoginToken");

            expect(localUserStoreMock.setMatrixSessionOwner).toHaveBeenCalledWith("bob");
        });

        it.each([
            ["another WorkAdventure user", "alice"],
            ["an unknown user (stored by an older version)", null],
        ])("should drop the stored session of %s once the exchange gives up", async (_, owner) => {
            const loginRequest = vi
                .fn()
                .mockRejectedValue(new MatrixError({ errcode: "M_FORBIDDEN", error: "Invalid login token" }, 403));
            const localUserStoreMock: MatrixLocalUserStore = {
                ...basicLocalUserStoreMock,
                getLocalUser: vi.fn().mockReturnValue({ uuid: "bob" }),
                getMatrixSessionOwner: vi.fn().mockReturnValue(owner),
                clearMatrixSession: vi.fn(),
            };

            await expect(
                new MatrixClientWrapper(
                    "testUrl",
                    localUserStoreMock,
                    vi.fn().mockReturnValue({ loginRequest }),
                ).exchangeLoginToken("LoginToken", []),
            ).rejects.toBeInstanceOf(InvalidLoginTokenError);

            // Otherwise the chat would fall back on it, and show bob the rooms and messages of its owner.
            expect(localUserStoreMock.clearMatrixSession).toHaveBeenCalledOnce();
        });

        it("should keep the stored session of the same user once the exchange gives up", async () => {
            const loginRequest = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
            const localUserStoreMock: MatrixLocalUserStore = {
                ...basicLocalUserStoreMock,
                getLocalUser: vi.fn().mockReturnValue({ uuid: "bob" }),
                getMatrixSessionOwner: vi.fn().mockReturnValue("bob"),
                clearMatrixSession: vi.fn(),
            };

            await expect(
                new MatrixClientWrapper(
                    "testUrl",
                    localUserStoreMock,
                    vi.fn().mockReturnValue({ loginRequest }),
                ).exchangeLoginToken("LoginToken", []),
            ).rejects.toThrow("Failed to fetch");

            expect(localUserStoreMock.clearMatrixSession).not.toHaveBeenCalled();
        });
    });
});
