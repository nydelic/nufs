# Security Policy

## Supported Versions

Security updates are provided for the latest release and the `main` branch of `nydelic/nufs`.

| Version                 | Supported           |
| ----------------------- | ------------------- |
| Latest release / `main` | Yes                 |
| Older releases          | No (please upgrade) |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues.

Instead, report them privately via [GitHub Security Advisories](https://github.com/nydelic/nufs/security/advisories/new). Please include:

- A clear description of the vulnerability and potential impact
- Steps to reproduce or a minimal proof of concept
- Affected package(s) (`@nufs/common`, `@nufs/server`, `@nufs/client`, `@nufs/client-svelte`) and version

We will acknowledge receipt and work with you on a coordinated fix and release.

## Production Security Checklist

When running Nufs in production:

- Keep `enableImpersonation: false` (or omit it) in production store configs — `impersonateUser` has no built-in authorization layer and is intended for local development only
- Validate authentication tokens or sessions in `auth.validateConnection` and reject unauthorized sockets by returning `false`
- Verify instance access permissions in `aggregators.buildMeta` and command permissions inside validators/handlers
- Never return raw server `State` or sensitive fields from `aggregators.buildObfuscatedState`
- Serve WebSockets over `wss://` behind a TLS-terminating reverse proxy
