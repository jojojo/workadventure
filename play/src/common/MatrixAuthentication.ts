/** Route only the compatibility authentication API to MAS, keeping rooms, sync and media on Synapse. */
export function matrixAuthenticationUrl(
    request: string,
    homeserver: string | undefined,
    authenticationService: string | undefined,
): string {
    if (!homeserver || !authenticationService) return request;
    const url = new URL(request);
    const server = new URL(homeserver);
    const prefix = server.pathname.replace(/\/$/, "");
    if (url.origin !== server.origin || !url.pathname.startsWith(`${prefix}/_matrix/client/`)) return request;
    const path = url.pathname.slice(prefix.length);
    if (!/^\/_matrix\/client\/(?:r0|v3|v1|unstable)\/(?:login|logout|refresh)(?:\/|$)/.test(path)) return request;
    const target = new URL(authenticationService);
    target.pathname = target.pathname.replace(/\/$/, "") + path;
    target.search = url.search;
    return target.toString();
}

/** MAS selects its upstream identity provider itself; Synapse provider IDs are not MAS provider IDs. */
export function matrixSsoRedirectUrl(
    homeserver: string,
    callback: string,
    identityProvider: string | undefined,
    authenticationService: string | undefined,
): URL {
    const url = new URL("_matrix/client/v3/login/sso/redirect", homeserver.replace(/\/+$/, "") + "/");
    if (!authenticationService && identityProvider) url.pathname += "/" + encodeURIComponent(identityProvider);
    url.searchParams.set("redirectUrl", callback);
    return new URL(matrixAuthenticationUrl(url.toString(), homeserver, authenticationService));
}
