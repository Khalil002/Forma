# ADR-0012: Java 25 LTS and the Spring Boot 4 line

- Status: Accepted
- Date: 2026-12-16

## Context and problem statement

The server stack is Spring Boot on a Java LTS release (CT-1). In December 2026 the LTS releases are Java 21 and
Java 25, and Spring Boot has the 3.5 line (maintenance) and the 4.x line (4.2 current). Which versions should a new
project start on?

## Decision drivers

- Longest support horizon for a multi-year release plan
- Access to current Spring features (API versioning, null-safety, structured logging)
- Avoiding a major framework migration soon after R1

## Considered options

1. Java 25 LTS with Spring Boot 4.2 (following new 4.x minors)
2. Java 21 LTS with Spring Boot 4.2
3. Java 21 LTS with Spring Boot 3.5

## Decision outcome

Chosen option: **Java 25 LTS with the Spring Boot 4 line (4.2 at the time of writing)**, updating to each new minor
release while it is in open-source support.

### Consequences

- Good, because both are current and supported well beyond R3.
- Good, because virtual threads, records, sealed types and pattern matching simplify the server.
- Bad, because some third-party libraries and generator templates may trail the newest Spring Boot line; the build
  pins compatible versions and CI catches incompatibilities.

## Pros and cons of the options

### Java 21 with Spring Boot 4.2

- Good, because Java 21 is very widely deployed.
- Bad, because it shortens the support horizon without a compensating benefit for a new project.

### Java 21 with Spring Boot 3.5

- Bad, because 3.5 is in maintenance and would require a major migration during the project.
