# ADR-0013: Encrypted off-site backups with pg_dump and restic

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

NFR-10 requires automatic, encrypted, off-site backups: daily, keeping 7 daily and 4 weekly, RPO ≤ 24 h,
RTO ≤ 48 h, with monthly restore tests. BR-OWN-05 requires that deleted users' data in backups expires within 30
days. The budget is about $0 (CB-2). How should backups work?

## Decision drivers

- Client-side encryption before data leaves the host
- Retention policy matching NFR-10 and BR-OWN-05
- Free or near-free off-site storage
- Simple, testable restores

## Considered options

1. Nightly `pg_dump` (custom format) backed up with restic to S3-compatible object storage (Cloudflare R2)
2. pgBackRest or WAL-G with continuous WAL archiving
3. Disk snapshots or copies to a second local disk

## Decision outcome

Chosen option: **nightly `pg_dump -Fc` and restic to Cloudflare R2**, run by a `backup` container:
`restic backup`, then `restic forget --keep-daily 7 --keep-weekly 4 --prune`, then a weekly `restic check`, with a
heartbeat to the job monitor after each success. A pre-deploy dump is also taken before every deployment.

### Consequences

- Good, because restic encrypts and deduplicates client-side; the storage provider never sees plaintext.
- Good, because the retention keeps no snapshot older than about four weeks, inside the 30-day limit.
- Good, because R2's free tier and lack of egress fees make monthly restore drills free.
- Bad, because daily logical dumps give an RPO of up to 24 hours; changes still on devices are re-uploaded after a
  restore (see [sync-architecture.md §9.2](../sync-architecture.md#92-server-restored-from-a-backup-epoch-change)).
- Bad, because losing the restic password makes backups unrecoverable; it is stored offline by the operator.

### Confirmation

A monthly drill restores the latest snapshot into a scratch PostgreSQL container, runs integrity queries and
records the result and duration in the restore log (NFR-10).

## Pros and cons of the options

### pgBackRest or WAL-G

- Good, because point-in-time recovery gives a much smaller RPO.
- Bad, because WAL archiving adds setup and monitoring beyond what an RPO of 24 hours requires; it can be adopted at
  the VPS stage.

### Local disk copies

- Bad, because they are not off-site and fail together with the laptop.
