import { MATRIX_AUTHENTICATION_URI, MATRIX_PUBLIC_URI } from "../../../Enum/EnvironmentVariable";
import { matrixAuthenticationUrl } from "../../../../common/MatrixAuthentication";

export function matrixAuthenticationFetch(
    delegate: typeof globalThis.fetch,
    homeserver = MATRIX_PUBLIC_URI,
    authenticationService = MATRIX_AUTHENTICATION_URI,
): typeof globalThis.fetch {
    return (input, init) => {
        if (!authenticationService) return delegate(input, init);
        const source = input instanceof Request ? input.url : input.toString();
        const target = matrixAuthenticationUrl(source, homeserver, authenticationService);
        if (target === source) return delegate(input, init);
        // Preserve the request's method, body, headers and cancellation when the SDK passes a Request.
        return delegate(input instanceof Request ? new Request(target, input) : target, init);
    };
}
