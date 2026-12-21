# Matrix integration

WorkAdventure can be integrated with a Matrix server to provide a chat in the game.
In order to do so, you will first need to set up OpenID Connect authentication on both [WorkAdventure](openid.md) and your Matrix server.

We have tested this integration with [Synapse](https://matrix-org.github.io/synapse/latest/).

## Session verification

WorkAdventure keeps the Matrix session and its encryption keys in this browser. After an OpenID Connect
reauthentication, it checks the stored session with Matrix's `/account/whoami` endpoint before exchanging the
new SSO login token. If the authenticated WorkAdventure user, Matrix user and device still match, the existing
session is reused. A device verified in Element therefore does not need to be verified again just because
WorkAdventure required another SSO login.

The first connection still requires verification. An explicit WorkAdventure logout closes the Matrix session;
a revoked session, a different account, a new browser, or cleared browser data can also require verification
again. Sessions saved before WorkAdventure recorded their owner are replaced once rather than reused without
an ownership check. Network errors and rate limits during the session check preserve the stored session for
the chat's normal reconnect path.

## Architecture

Both WorkAdventure and Synapse must be configured to use the same OpenID Connect provider.

```mermaid
graph LR
    A[WorkAdventure] --> B[OpenID Connect Provider]
    C[Synapse] --> B[OpenID Connect Provider]
    A --> C
```

### Matrix Authentication Service (MAS)

This fork supports MAS through its Matrix compatibility API (`m.login.sso` / `m.login.token`),
including the desktop SSO callback, refresh-token rotation and logout. It does not use native Matrix OAuth.
MAS must have the same upstream OpenID provider as WorkAdventure.

If the homeserver already proxies `/_matrix/client/*/login`, `logout` and `refresh` to MAS, no extra setting
is needed. If MAS is exposed separately, as on Cloudron Synapse package 2.0.0, configure:

```dotenv
MATRIX_PUBLIC_URI=https://matrix.example.org
MATRIX_API_URI=https://matrix.example.org
MATRIX_AUTHENTICATION_URI=https://account.example.org
```

`MATRIX_AUTHENTICATION_URI` is a public HTTP(S) service root without credentials, query or fragment.
Only authentication paths for the configured homeserver are sent there; sync, rooms, identity checks,
media and Synapse administration stay on the homeserver. The browser needs CORS access to MAS.
The server-side admin password login also uses MAS. Admin credentials must refer to an account
whose password login and Synapse administration privileges are available after migration.

Synapse-specific identity provider IDs are omitted from the MAS redirect; MAS selects the upstream
provider. Existing sessions and encryption stores are preserved. If the migration revoked a session,
reconnect via SSO and verify the replacement device as usual. Without this optional variable,
classic Synapse SSO and its identity provider selection are unchanged.


The fork includes a versioned [matrix-js-sdk 45.2 compatibility patch](../../../patches/matrix-js-sdk+45.2.0.patch).
The SDK removed `tokenRefreshFunction` in favour of native OAuth2 token management. Our existing SSO
compatibility sessions still use Matrix `/refresh`, so the patch restores this optional callback while
leaving native OAuth2 behaviour intact. The SDK retains its single-flight refresh coordination and token
expiry checks. WorkAdventure persists rotations and rejects late results after logout or an owner change.
Regression tests use the real SDK, including concurrent requests, reopening, transient failures and revocation.

## Synapse configuration

### OpenID Connect provider

Follow the documentation at https://matrix-org.github.io/synapse/latest/openid.html to configure Synapse with your OpenID Connect provider.

> [!WARNING]
> You will set up 2 different "applications" in your OpenID Connect provider: one for WorkAdventure and one for Synapse.
> Each application must have its own client ID, client secret and redirect URI.  
> Do not use the same client ID for both applications.

Some important parts of the configuration are:

Depending on your OpenID Connect provider, you will need to use the `user_mapping_provider` option to map the OpenID Connect users to a Matrix user ID.
The hardest part is finding the right value for the _local part_ of the identifier. This is the part before the `:` in the Matrix user ID (e.g. `@localpart:matrix.org`).

For example, if your OpenID Connect provider returns the `email` claim, you can use the following configuration:

```
oidc_providers:
  - idp_id: <some-id>
    idp_name: <some-name>
    issuer: "https://<provider-url>"
    
    # Use skip_verification if your OpenID Connect provider is not using a valid certificate or is using HTTP instead of HTTPS.
    # skip_verification: true
    client_id: "<client-id>"
    client_secret: "<client-secret>"
    scopes: ["openid", "email", "profile"]

    # In case your OpenID Connect provider does not provide the claims in the ID token, but only provides them in the userinfo endpoint, use the option below:
    # user_profile_method: "userinfo_endpoint"

    user_mapping_provider:
      config:
        # Here, we are using the beginning of the email as the local part of the Matrix user ID.
        # For example, if the email is "john.doe@example", the local part will be "john.doe".
        # You can customize this to your needs.
        localpart_template: "{{ user.email.split('@')[0] }}"
        display_name_template: "{{ user.name }}"
        email_template: "{{ user.email }}"
```        

Use the `sso.client_whitelist` option to skip the Matrix "Continue to your account" page.
You should whitelist the URL of your WorkAdventure instance. Don't forget to end the URL with a `/`.

```
sso:
  client_whitelist:
    # Replace the URL below with the URL of your WorkAdventure instance. Don't forget the trailing slash.
    - http://play.workadventure.localhost/
```

### Administrator

In addition to providing the OpenID Connect configuration, you will need to provide an administrator user to the WorkAdventure
integration. This user will be used by WorkAdventure to create rooms and invite users to those rooms.

You can create a new user in Synapse using the `register_new_matrix_user` script:

```
register_new_matrix_user -u admin-wa -p mypassword -c /etc/matrix-synapse/homeserver.yaml -a http://localhost:8008
```

See https://manpages.debian.org/testing/matrix-synapse/register_new_matrix_user.1.en.html


### Configuring WorkAdventure to point to the Synapse server

#### With docker-compose

If you are using docker-compose to start WorkAdventure, you can set the following environment variables in your `.env` file:

```
# The internal URL of the Matrix server. This is the URL that the WorkAdventure server will use to communicate with the Matrix server.
# If your Matrix server is running on the same Docker host as WorkAdventure, you can use the container name as the hostname.
# If your Matrix server is running out of Docker, use the full URL.
MATRIX_API_URI=
# The public URL of the Matrix server. This is the URL that the WorkAdventure clients will use to communicate with the Matrix server.
MATRIX_PUBLIC_URI=
# The Matrix server name used in Matrix user and room IDs. This must match the server_name in the Synapse configuration.
MATRIX_DOMAIN=
# A valid Matrix user that will be used to create rooms and invite users.
MATRIX_ADMIN_USER=
MATRIX_ADMIN_PASSWORD=
# Enable automatic synchronization of WOKA avatar and display name to Matrix profile (default: true)
MATRIX_AUTO_SYNC=true
# Optional: an access token of MATRIX_ADMIN_USER, used instead of the password (see below).
#MATRIX_ADMIN_ACCESS_TOKEN=
```

#### With the Helm chart

If you are using the Helm chart to deploy WorkAdventure, you can set the following values in your `values.yaml` file:

**values.yaml**
```yaml
play:
  env:
    # The internal URL of the Matrix server. This is the URL that the WorkAdventure server will use to communicate with the Matrix server.
    # If your Matrix server is running on the same Kubernetes namespace as WorkAdventure, you can use the service name as the hostname.
    # If your Matrix server is running out of the Kubernetes namespace, use the full URL.
    MATRIX_API_URI: ""
    # The public URL of the Matrix server. This is the URL that the WorkAdventure clients will use to communicate with the Matrix server.
    MATRIX_PUBLIC_URI: ""
    # The Matrix server name used in Matrix user and room IDs. This must match the server_name in the Synapse configuration.
    MATRIX_DOMAIN: ""
    # A valid Matrix user that will be used to create rooms and invite users.
    MATRIX_ADMIN_USER: ""
    # Enable automatic synchronization of WOKA avatar and display name to Matrix profile (default: true)
    MATRIX_AUTO_SYNC: "true"
  secretEnv:
    MATRIX_ADMIN_PASSWORD: ""
    # Optional: an access token of MATRIX_ADMIN_USER, used instead of the password (see below).
    # MATRIX_ADMIN_ACCESS_TOKEN: ""
```

#### Using an access token instead of a password

By default, WorkAdventure logs in as `MATRIX_ADMIN_USER` with `MATRIX_ADMIN_PASSWORD` and caches the token it gets.
If you set `MATRIX_ADMIN_ACCESS_TOKEN`, WorkAdventure uses this token as is and never logs in. The password is then not needed.

You need the token if your Synapse delegates its authentication to the
[Matrix Authentication Service](https://element-hq.github.io/matrix-authentication-service/) (MAS):
password login is no longer available to WorkAdventure in that case.

To issue a token:

- **Without MAS**, log in once as the admin user and keep the `access_token` from the response:

  ```bash
  curl -X POST https://matrix.example.com/_matrix/client/v3/login \
    -H 'Content-Type: application/json' \
    -d '{"type":"m.login.password","identifier":{"type":"m.id.user","user":"admin"},"password":"...","initial_device_display_name":"workadventure-services"}'
  ```

  Do not ask for a refresh token: the access token must not expire.
- **With MAS**, use `mas-cli manage issue-compatibility-token <admin user> <device id> --yes-i-want-to-grant-synapse-admin-privileges`.

If the token is revoked (for instance by logging out its device), WorkAdventure logs an error mentioning
`MATRIX_ADMIN_ACCESS_TOKEN` and every Matrix call fails until you set a new token and restart.

## Custom Matrix homeservers (not the reference Synapse setup)

WorkAdventure is tested against a **Synapse**-style stack with **OpenID Connect** configured as described above. If you use **another Matrix server** (Dendrite, Conduit, commercial hosting, etc.) or a **heavily customized Synapse**, be aware that:

1. **The same OIDC issuer** must be trusted by both WorkAdventure and the Matrix server, and user mapping to stable Matrix IDs must be consistent; mismatches break login or room membership.
2. **Profile APIs** (`/profile` display name and avatar) must behave per the Matrix spec. WorkAdventure syncs the in-game name and WOKA image to the user’s **global Matrix profile**; servers that restrict profile updates or media uploads may cause avatars or names not to match in chat.
> [!NOTE]  
> **Profile synchronization**: By default, WorkAdventure automatically synchronizes your in-game display name and WOKA avatar to your Matrix profile. This means that when you change your character name or appearance in WorkAdventure, it will be reflected in your Matrix profile across all Matrix clients (like Element).
> 
> If this behavior is undesirable (e.g., it causes notification spam for users of other Matrix clients), you can disable it by setting `MATRIX_AUTO_SYNC=false`. When disabled, your Matrix profile will remain unchanged regardless of your in-game character modifications.3. **E2E encryption** uses the matrix-js-sdk **Rust crypto** path; very old or unusual server configurations might surface interoperability issues—check client and server logs if sync or decryption fails.
4. **Federation** is not required for WorkAdventure’s own flows, but if you federate users across rooms, ensure your homeserver’s federation and identity settings match your expectations.

**If something fails:** verify `MATRIX_PUBLIC_URI` / `MATRIX_API_URI` from both browser and server, confirm OIDC client registration (separate clients for WA and Matrix), and compare with a known-good Synapse setup from this repo’s `docker-compose` example. For application-level behaviour, see [Matrix developer notes](../contributing/matrix-dev.md).

## Developer notes

If you are looking for a developer description of the WorkAdventure / Matrix integration, you can find it in the 
[Matrix developer notes](../contributing/matrix-dev.md).
