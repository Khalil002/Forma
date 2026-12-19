# ADR-0010: Home hosting with Docker Compose behind Cloudflare Tunnel

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

Releases R1 to R3 run on an old laptop on a residential connection, possibly with a dynamic IP and no UPS (CI-1),
with a budget of about $0 (CB-2). Exposing a home machine is a security risk (RK-2). The environment must move to a
$5–15/month VPS later without code changes (NFR-11). How should the server be deployed and exposed?

## Decision drivers

- No inbound ports on the home router; home IP not exposed
- TLS for all traffic (COM-01)
- Reproducible environment, portable to a VPS in under 2 hours
- Near-zero cost

## Considered options

1. Docker Compose on the laptop, exposed through Cloudflare Tunnel
2. Port forwarding to a reverse proxy (Caddy) with dynamic DNS
3. Tailscale Funnel or ngrok
4. A free-tier cloud VM from the start

## Decision outcome

Chosen option: **Docker Compose (`api`, `postgres`, `backup`, `cloudflared`, and `web` from R3) on Ubuntu Server
LTS, exposed only through Cloudflare Tunnel**, with images built in CI and pulled by a deploy script on the host.
Hardening is described in [security-architecture.md §8](../security-architecture.md#8-home-server-hardening).

### Consequences

- Good, because there are no open inbound ports, the home IP is hidden, and dynamic IPs do not matter.
- Good, because Cloudflare provides TLS, DDoS protection, WAF and rate-limiting rules on the free plan.
- Good, because the same Compose project runs unchanged on a VPS; moving the tunnel keeps DNS and clients unchanged.
- Bad, because a domain name is required (about $10 per year).
- Bad, because Cloudflare terminates TLS and can see traffic; it is named as a data processor in the privacy policy.
- Bad, because availability depends on home power and internet; the offline-first app absorbs outages (NFR-09).

### Confirmation

The host migration runbook is rehearsed on a scratch VM before R3 (NFR-11), and the uptime monitor reports monthly
availability (NFR-09).

## Pros and cons of the options

### Port forwarding with Caddy and dynamic DNS

- Good, because there is no third party in the request path.
- Bad, because it exposes the home IP and router, and breaks behind carrier-grade NAT.

### Tailscale Funnel or ngrok

- Good, because setup is quick.
- Bad, because free tiers limit bandwidth, hostnames or custom domains.

### Free-tier cloud VM

- Good, because availability is better.
- Bad, because always-free VMs are scarce, small or time-limited, and the project already has suitable hardware.
