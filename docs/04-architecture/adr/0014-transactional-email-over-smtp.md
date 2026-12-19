# ADR-0014: Transactional email through an SMTP provider

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

Registration needs email verification (BR-ACC-07), password reset needs emailed links (BR-ACC-05), and email changes
need verification (ACC-11). The server must use an external email provider (SW-03). Volume in R1 to R3 is small.
Which provider and integration should be used?

## Decision drivers

- Deliverability with SPF, DKIM and DMARC on Forma's domain
- A permanent free tier sufficient for early usage
- Easy replacement if terms or prices change

## Considered options

1. Resend over SMTP
2. Brevo over SMTP
3. Amazon SES
4. Postmark
5. Sending directly from the home server

## Decision outcome

Chosen option: **Resend, integrated through standard SMTP (Spring Mail)**, with Brevo as the ready fallback. Emails
are rendered by the `notification` module from localized templates (EN, ES) in the user's language and sent
asynchronously after the triggering transaction commits.

### Consequences

- Good, because SMTP keeps the provider swappable by configuration only.
- Good, because the free tier (3,000 emails per month, 100 per day) covers R1 to R3 comfortably.
- Bad, because the daily cap could be reached by abuse; rate limits on registration, re-send and reset requests
  keep volume bounded.
- Bad, because the provider processes email addresses outside Colombia; it is listed as a processor in the privacy
  policy.

## Pros and cons of the options

### Brevo

- Good, because it offers 300 emails per day free.
- Bad, because the product is marketing-oriented; kept as the fallback.

### Amazon SES

- Good, because it is cheapest at volume.
- Bad, because it needs an AWS account and a sandbox exit process.

### Postmark

- Good, because it has excellent deliverability.
- Bad, because its free tier is only 100 emails per month.

### Direct sending from home

- Bad, because residential IP ranges are rejected by most mail receivers.
