# Forma: Server detailed design

This document refines the API application's components ([architecture overview §3.3](../04-architecture/architecture-overview.md#33-level-3-api-application-components))
into packages, classes, ports and transaction boundaries. Every module follows the same hexagonal layout, so a
reader who knows one module knows where everything lives in the others.

Class and attribute names follow the [domain model](../03-analysis/domain-model.md). Persistence-facing names
(repositories, entities) follow the domain model and the sync tables of
[sync-architecture.md §4](../04-architecture/sync-architecture.md#4-server-design); the physical schema is
specified in the database design.

---

## 1. Conventions

### 1.1 Package layout

The root package is `dev.forma`. Each module is a top-level package that Spring Modulith treats as an application
module.

```
dev.forma.<module>/
  api/                       inbound adapters
    rest/                    controllers implementing the generated OpenAPI interfaces
    mapper/                  DTO <-> command/result mappers (MapStruct)
  application/
    port/in/                 use-case interfaces (inbound ports) and their command/result records
    port/out/                outbound ports (repositories, gateways) declared by this module
    service/                 use-case implementations; transaction boundaries live here
    sync/                    SyncUnitHandler implementations (data-owning modules only)
  domain/                    aggregates, entities, value objects, domain services, domain events
  infrastructure/
    persistence/             JPA entities, Spring Data repositories, adapters implementing port/out
    <gateway>/               other outbound adapters (smtp, objectstore, crypto, ...)
  <Module>Api.java           published API (interfaces and records other modules may use)
  package-info.java          @ApplicationModule(allowedDependencies = ...)
```

| Rule | Enforcement |
|---|---|
| `domain` imports only the JDK and `dev.forma.shared.kernel` | ArchUnit |
| `application` imports `domain`, its own ports and other modules' published API only | ArchUnit + Spring Modulith `verify()` |
| `api` and `infrastructure` are never imported by another module | Spring Modulith (internal packages) |
| No module reads another module's tables | Each JPA entity is package-private to its module's `infrastructure.persistence` |
| No cycles between modules | Spring Modulith `verify()` |
| Controllers contain no business logic: map, call one use case, map back | ArchUnit (controllers depend only on `port.in` and mappers) |

### 1.2 Modelling style

| Kind | Java construct | Example |
|---|---|---|
| Identifier | `record` wrapping a `UUID` | `UserId`, `ProgramId`, `UnitId` |
| Value object | immutable `record` validating in its compact constructor | `EmailAddress`, `Weight`, `SetTargets`, `RestSetting` |
| Aggregate root | `final class` with private state, factory methods and intention-revealing commands; never exposes mutable collections | `Program`, `Workout`, `User` |
| Aggregate member | class owned by the root, created only through the root | `Week`, `WorkoutSet` |
| Domain service | stateless `final class`, pure functions over domain types | `ProgramSequence`, `RecordsCalculator` |
| Domain event | `record` implementing `DomainEvent` | `UserRegistered` |
| Command / result | `record` in `port.in` | `SignInCommand`, `IssuedSession` |

The domain model is plain Java. JPA entities live in `infrastructure.persistence` and are mapped to and from the
domain with MapStruct mappers (architecture decision, ADR-0001). Time comes from an injected `java.time.Clock`, IDs
from the `IdGenerator` port, so every domain rule is deterministic under test.

### 1.3 Shared kernel and platform

```mermaid
classDiagram
  direction LR
  class UserId {
    <<record>>
    +UUID value
  }
  class UnitId {
    <<record>>
    +UUID value
  }
  class Version {
    <<record>>
    +long value
    +isNewerThan(Version) boolean
  }
  class Weight {
    <<record>>
    +long grams
    +ofKg(BigDecimal) Weight
    +toKg() BigDecimal
  }
  class UnitType {
    <<enumeration>>
    PREFERENCES
    CUSTOM_EXERCISE
    EXERCISE_NOTE
    PROGRAM
    TRAINING_STATE
    WORKOUT
    SKIPPED_ENTRY
    BODY_ENTRY
  }
  class DomainException {
    <<abstract>>
    +ErrorCode code
    +Map extensions
  }
  class ValidationException {
    +List~FieldViolation~ violations
  }
  class FieldViolation {
    <<record>>
    +String pointer
    +String code
  }
  class ErrorCode {
    <<enumeration>>
    VALIDATION_FAILED
    NOT_FOUND
    EMAIL_IN_USE
    LINK_EXPIRED
    LINK_USED
    EMAIL_NOT_VERIFIED
    SIGN_IN_LOCKED
    UNAUTHENTICATED
    SESSION_EXPIRED
    SESSION_REVOKED
    PROGRAM_CONFLICT
    PRECONDITION_REQUIRED
  }
  class DomainEvent {
    <<interface>>
    +occurredAt() Instant
  }
  class IdGenerator {
    <<interface>>
    +newId() UUID
  }
  DomainException <|-- ValidationException
  ValidationException o-- FieldViolation
  DomainException --> ErrorCode
```

`dev.forma.shared.kernel` holds the types above plus `Validation` (an accumulating list of `FieldViolation`s),
`Language`, `WeightUnit`, `LengthUnit`, `TrackingType`, `SetType` and the canonical quantity records `Weight`
(integer grams), `DurationSeconds` and `DistanceMetres`. Quantities are integers in the smallest stored unit so
that rules give identical results in Java and TypeScript (see [shared-domain.md §2](shared-domain.md#2-numeric-model)).

`dev.forma.platform` is not a domain module; it holds cross-cutting infrastructure:

| Package | Classes | Responsibility |
|---|---|---|
| `platform.web` | `ProblemDetailsAdvice`, `AppVersionFilter`, `TraceIdFilter`, `JacksonConfig` | problem+json mapping (§11), `426` for unsupported app versions, unknown-property rejection |
| `platform.security` | `SecurityConfig`, `JwtDecoderConfig`, `ActiveSessionFilter`, `CurrentUser` (argument resolver) | JWT validation, per-request session check with cache, user identity from the token only |
| `platform.ratelimit` | `RateLimitFilter`, `RateLimitPolicies` | Bucket4j buckets per scope ([api-design §8](../04-architecture/api-design.md#8-rate-limiting)) |
| `platform.idempotency` | `IdempotentExecutor`, `IdempotencyRecordRepository` | `Idempotency-Key` handling for auth and export `POST`s (sync push uses its own batch table) |
| `platform.observability` | `RequestLoggingFilter`, `MetricsConfig` | JSON logs with trace, user and batch IDs; Micrometer metrics |

---

## 2. Module map and dependencies

```mermaid
flowchart LR
  identity["identity"]
  account["account"]
  catalog["catalog"]
  exercises["exercises"]
  programs["programs"]
  training["training"]
  records["records (R3)"]
  sync["sync"]
  notification["notification"]
  kernel["shared.kernel"]

  account -->|"UserProfileQuery"| identity
  account -->|"SyncUnitHandler SPI"| sync
  exercises -->|"BuiltInExerciseLookup"| catalog
  exercises -->|"SyncUnitHandler SPI"| sync
  programs -->|"ExerciseReferenceApi"| exercises
  programs -->|"PreferencesQuery"| account
  programs -->|"SyncUnitHandler SPI, UnitWriteApi"| sync
  training -->|"ExerciseReferenceApi, implements ExerciseUsagePort"| exercises
  training -->|"SyncUnitHandler SPI, UnitWriteApi"| sync
  records -->|"WorkoutHistoryQuery"| training
  records -->|"ExerciseReferenceApi"| exercises
  notification -->|"AuthLinkIssuer, UserProfileQuery"| identity
  notification -->|"PreferencesQuery"| account
  identity -.->|"domain events"| notification
```

Arrows are compile-time dependencies (who imports whose published API); the dashed arrow is an event flow. `sync`
depends on no data module: it discovers every `SyncUnitHandler` bean through its SPI, so adding the `body` module
(R2) adds a handler and nothing else. The detailed contracts of each published interface are in
[interface-specifications.md](interface-specifications.md).

---

## 3. identity

Owns credentials, email verification, sessions, refresh tokens, sign-in throttling and the one-time tokens of
[security-architecture.md §3](../04-architecture/security-architecture.md#3-authentication). Rules: BR-ACC-01, 03,
04, 05, 07. Use cases: UC-01, UC-02, UC-03, UC-04.

### 3.1 Packages

```
dev.forma.identity
  api.rest        AuthController (registrations, email-verifications, sessions, password-resets),
                  MeSessionsController (/me/sessions), EmailChangeController (/me/email-change)
  api.web         LinkPageController: server-rendered "Confirm my email" and "Set a new password" pages (R1)
  application.port.in   RegisterAccountUseCase, ExchangeRegistrationTicketUseCase, VerifyEmailUseCase,
                        ResendVerificationUseCase, SignInUseCase, RefreshSessionUseCase, SignOutUseCase,
                        RevokeSessionUseCase, RequestPasswordResetUseCase, ConfirmPasswordResetUseCase,
                        StartEmailChangeUseCase, ListSessionsQuery
  application.port.out  UserRepository, SessionRepository, RefreshTokenRepository, OneTimeTokenRepository,
                        SignInThrottleRepository, PasswordHasher, CommonPasswordList, AccessTokenIssuer,
                        SecureTokenGenerator, TokenHasher, RefreshTokenDeriver, DomainEventPublisher
  application.service   RegistrationService, EmailVerificationService, SignInService, SessionService,
                        PasswordResetService, EmailChangeService, AuthLinkService
  domain          User, EmailAddress, PasswordHash, PasswordPolicy, Session, RefreshToken,
                  RefreshTokenRotation, SignInThrottle, OneTimeToken, TokenPurpose, events
  infrastructure  persistence (JPA), crypto (Argon2PasswordHasher, Sha256TokenHasher, HmacRefreshTokenDeriver,
                  JwtAccessTokenIssuer), passwords (BundledCommonPasswordList)
  IdentityApi     AuthLinkIssuer, UserProfileQuery, SessionStatusQuery, events
```

### 3.2 Domain classes

```mermaid
classDiagram
  direction TB
  class User {
    -UserId id
    -EmailAddress email
    -EmailAddress pendingEmail
    -PasswordHash passwordHash
    -AccountStatus status
    -Set~Role~ roles
    -Language registrationLanguage
    -Instant emailVerifiedAt
    +register(UserId, EmailAddress, PasswordHash, Language, Instant) User$
    +markEmailVerified(Instant) void
    +requestEmailChange(EmailAddress) void
    +confirmEmailChange(EmailAddress, Instant) void
    +changePassword(PasswordHash) void
    +ensureCanSignIn() void
  }
  class EmailAddress {
    <<record>>
    +String value
    +of(String) EmailAddress$
  }
  class PasswordPolicy {
    +check(String raw) Validation
  }
  class CommonPasswordList {
    <<interface>>
    +contains(String raw) boolean
  }
  class Session {
    -SessionId id
    -UserId userId
    -UUID deviceId
    -String deviceName
    -Instant createdAt
    -Instant lastRefreshedAt
    -Instant expiresAt
    -Instant revokedAt
    -RevokeReason revokeReason
    +start(SessionId, UserId, DeviceInfo, Instant) Session$
    +extend(Instant) void
    +revoke(RevokeReason, Instant) void
    +isActive(Instant) boolean
  }
  class RefreshToken {
    -RefreshTokenId id
    -SessionId sessionId
    -int generation
    -String tokenHash
    -Instant issuedAt
    -Instant usedAt
    +markUsed(Instant) void
    +isUsed() boolean
  }
  class RefreshTokenRotation {
    +decide(RefreshToken presented, RefreshToken successor, Session, Instant) RotationDecision
  }
  class RotationDecision {
    <<sealed>>
    Rotate
    ReplayGrace
    ReuseDetected
    SessionInactive
  }
  class SignInThrottle {
    -String emailKey
    -int failedAttempts
    -Instant windowStartedAt
    -Instant lockedUntil
    +isLocked(Instant) boolean
    +registerFailure(Instant) void
    +reset() void
  }
  class OneTimeToken {
    -UUID id
    -UserId userId
    -TokenPurpose purpose
    -String tokenHash
    -EmailAddress email
    -Instant expiresAt
    -Instant usedAt
    -Instant supersededAt
    +consume(Instant) void
    +supersede(Instant) void
  }
  class TokenPurpose {
    <<enumeration>>
    EMAIL_VERIFICATION
    EMAIL_CHANGE
    PASSWORD_RESET
    REGISTRATION_TICKET
  }
  User --> EmailAddress
  PasswordPolicy --> CommonPasswordList
  Session "1" *-- "1..*" RefreshToken : token chain
  RefreshTokenRotation ..> RotationDecision
  OneTimeToken --> TokenPurpose
```

Notes:
- `SignInThrottle` is keyed by a hash of the normalized email, not by the user, so a locked registered email and
  an unregistered email answer identically (security-architecture §3.4).
- `RefreshToken.generation` numbers the tokens of one session. The successor's raw value is derived as
  `HMAC-SHA256(refreshKey, sessionId ‖ generation+1 ‖ presentedRaw)`, so the 60-second lost-response grace can
  return the same successor again without the server ever storing a raw token.
- `OneTimeToken.consume` throws `LinkException(LINK_EXPIRED | LINK_USED)`; a superseded token counts as used.
- An unverified user (`status = UNVERIFIED`) is removed by the nightly `UnverifiedAccountCleanupJob` after 7 days.

### 3.3 Application services

```mermaid
classDiagram
  direction LR
  class RegistrationService {
    +register(RegisterCommand) RegistrationResult
    +exchangeTicket(ExchangeTicketCommand) IssuedSession
  }
  class EmailVerificationService {
    +verify(String rawToken) void
    +resend(String email) void
  }
  class SignInService {
    +signIn(SignInCommand) IssuedSession
  }
  class SessionService {
    +refresh(String rawRefreshToken) IssuedSession
    +signOut(SessionId) void
    +revoke(UserId, SessionId) void
    +list(UserId) List~SessionView~
    +isActive(SessionId) boolean
  }
  class PasswordResetService {
    +request(String email) void
    +confirm(String rawToken, String newPassword) void
  }
  class AuthLinkService {
    +issueVerificationLink(UserId) IssuedLink
    +issueEmailChangeLink(UserId) IssuedLink
    +issuePasswordResetLink(UserId) IssuedLink
  }
  class SessionIssuer {
    +openSession(User, DeviceInfo) IssuedSession
  }
  RegistrationService --> SessionIssuer
  SignInService --> SessionIssuer
  SessionService --> SessionIssuer
  RegistrationService ..> UserRepository
  SignInService ..> SignInThrottleRepository
  SignInService ..> PasswordHasher
  SessionIssuer ..> AccessTokenIssuer
  SessionIssuer ..> RefreshTokenDeriver
  AuthLinkService ..> OneTimeTokenRepository
  class UserRepository {
    <<interface>>
  }
  class SignInThrottleRepository {
    <<interface>>
  }
  class PasswordHasher {
    <<interface>>
  }
  class AccessTokenIssuer {
    <<interface>>
  }
  class RefreshTokenDeriver {
    <<interface>>
  }
  class OneTimeTokenRepository {
    <<interface>>
  }
```

### 3.4 Ports

```java
// application.port.in
public interface RegisterAccountUseCase {
    RegistrationResult register(RegisterCommand command);
}
public record RegisterCommand(String email, String password, WeightUnit weightUnit, LengthUnit lengthUnit,
                              Language language, DeviceInfo device) {}
public record RegistrationResult(UUID registrationId, String registrationTicket, Instant ticketExpiresAt) {}

public interface ExchangeRegistrationTicketUseCase {
    IssuedSession exchange(UUID registrationId, String rawTicket, DeviceInfo device); // 403 email_not_verified before verification
}
public interface SignInUseCase {
    IssuedSession signIn(SignInCommand command);
}
public record SignInCommand(String email, String password, DeviceInfo device) {}
public record DeviceInfo(UUID deviceId, String deviceName, Platform platform, String appVersion) {}
public record IssuedSession(UserId userId, SessionId sessionId, String accessToken, Instant accessTokenExpiresAt,
                            String refreshToken, Instant refreshTokenExpiresAt) {}

public interface RefreshSessionUseCase {
    IssuedSession refresh(String rawRefreshToken);
}

// application.port.out
public interface UserRepository {
    Optional<User> findById(UserId id);
    Optional<User> findByEmail(EmailAddress email);          // case-insensitive (BR-ACC-01)
    boolean existsByEmailOrPendingEmail(EmailAddress email);
    void save(User user);
}
public interface SessionRepository {
    Optional<Session> findById(SessionId id);
    List<Session> findActiveByUser(UserId user, Instant now);
    void save(Session session);
    int revokeAllForUser(UserId user, RevokeReason reason, Instant now);
}
public interface RefreshTokenRepository {
    Optional<RefreshToken> findByHashForUpdate(String tokenHash);  // SELECT ... FOR UPDATE
    Optional<RefreshToken> findSuccessor(RefreshTokenId id);
    void save(RefreshToken token);
}
public interface OneTimeTokenRepository {
    Optional<OneTimeToken> findByHashForUpdate(TokenPurpose purpose, String tokenHash);
    List<OneTimeToken> findOpen(UserId user, TokenPurpose purpose);
    void save(OneTimeToken token);
}
public interface SignInThrottleRepository {
    SignInThrottle getOrCreate(String emailKey);
    void save(SignInThrottle throttle);
}
public interface PasswordHasher {
    PasswordHash hash(String raw);
    boolean matches(String raw, PasswordHash hash);
    boolean needsRehash(PasswordHash hash);
}
public interface AccessTokenIssuer {
    AccessToken issue(UserId user, SessionId session, Set<Role> roles, Instant now); // ES256 JWT, 15 min
}
public interface SecureTokenGenerator { String newToken(); }          // 256-bit, base64url
public interface TokenHasher { String sha256(String raw); }
public interface RefreshTokenDeriver { String successorOf(String presentedRaw, SessionId session, int generation); }
public interface DomainEventPublisher { void publish(DomainEvent event); }
```

### 3.5 Transactions, validation and errors

| Use case | Transaction | Notes |
|---|---|---|
| `register` | One transaction: insert `User` (UNVERIFIED), registration ticket; publish `UserRegistered` | Email is sent after commit by `notification` (§10); `409 email_in_use` if the email or a pending email exists |
| `verify` | One transaction: lock token, consume, `User.markEmailVerified` (or `confirmEmailChange` for `EMAIL_CHANGE`) | `410 link_expired` / `410 link_used` |
| `resend` | One transaction: per-account 1-minute check, publish `VerificationEmailRequested` | Always `202`, also for unknown or verified emails |
| `signIn` | Two transactions: the failure path updates `SignInThrottle` in `REQUIRES_NEW` so the counter commits although the request fails; the success path resets the throttle and opens the session | `429 sign_in_locked` (with `Retry-After`) is checked before the password; `401 invalid_credentials`; `403 email_not_verified` only after a correct password |
| `refresh` | One transaction with the presented token row locked `FOR UPDATE`, so two concurrent refreshes of the same token serialize | Reuse outside the grace revokes the session in the same transaction and returns `401 session_revoked` |
| `confirm` (reset) | One transaction: consume token, change password, revoke all sessions, invalidate the session cache after commit | |

Validation order for every command: structural validation (generated Bean Validation on DTOs, `400`/`422`) →
value objects (`EmailAddress.of`, `PasswordPolicy.check`, `422` with field pointers such as `/password` and code
`password_too_common`) → aggregate rules (status, lockout, token state).

---

## 4. account

Owns the profile (display name, R3), the `preferences` sync unit (BR-OWN-04, BR-ACC-02, LOG-15) and, from R3,
export and account deletion (BR-OWN-05, 06).

```
dev.forma.account
  api.rest              MeController (GET /me, R3 PATCH /me, DELETE /me), PreferencesController (R3), ExportController (R3)
  application.port.in   GetMeQuery, GetPreferencesQuery, ReplacePreferencesUseCase (R3), StartExportUseCase (R3),
                        DeleteAccountUseCase (R3)
  application.port.out  PreferencesRepository, ProfileRepository, ExportStore (R3)
  application.sync      PreferencesSyncHandler
  domain                Preferences, AutoFinishPeriod, Profile, DisplayName
  AccountApi            PreferencesQuery
```

```mermaid
classDiagram
  direction LR
  class Preferences {
    -UnitId id
    -UserId owner
    -WeightUnit weightUnit
    -LengthUnit lengthUnit
    -Language language
    -AutoFinishPeriod autoFinish
    -boolean programGuideSeen
    +idFor(UserId) UnitId$
    +fromSnapshot(UserId, PreferencesSnapshot) Preferences$
    +toSnapshot() PreferencesSnapshot
  }
  class AutoFinishPeriod {
    <<record>>
    +Integer hours
    +off() AutoFinishPeriod$
    +isOff() boolean
  }
  class PreferencesSyncHandler {
    +type() UnitType
    +policy() ConflictPolicy
    +validate(UserId, PreferencesSnapshot, Optional) Validation
    +save(UserId, PreferencesSnapshot, Version) void
  }
  class PreferencesQuery {
    <<interface>>
    +languageOf(UserId) Optional~Language~
  }
  Preferences --> AutoFinishPeriod
  PreferencesSyncHandler ..> Preferences
```

- The preferences unit has the deterministic ID `UUIDv5(user ID, "preferences")`. It is created on the device that
  registers (from the choices on SCR-02) and reaches the server in the first push; other devices show defaults
  until it arrives. The registration language is also kept on `User` as the email language until preferences exist.
- `AutoFinishPeriod.hours` is `null` (off) or 1 to 72; the app offers the values of SCR-63.
- Account deletion (R3) runs one transaction per module through each module's `UserDataEraser` implementation,
  orchestrated by `DeleteAccountService`, after identity has revoked all sessions (BR-OWN-05).

---

## 5. catalog

Owns built-in exercises, their source and license (EXER-03, SW-04), media references and the global catalog change
feed ([sync-architecture §5.6](../04-architecture/sync-architecture.md#56-catalog-feed)).

```
dev.forma.catalog
  api.rest              CatalogController (GET /catalog/exercises/changes)
  application.port.in   CatalogFeedQuery, ImportCatalogUseCase
  application.port.out  CatalogExerciseRepository, CatalogSequence, ExerciseDatasetReader, MediaStore
  domain                CatalogExercise, LocalizedText, ExerciseSource, MediaRef, Muscle, Equipment
  infrastructure        persistence, dataset (JSON dataset reader), objectstore (S3-compatible MediaStore)
  CatalogApi            BuiltInExerciseLookup
```

```mermaid
classDiagram
  direction LR
  class CatalogExercise {
    -ExerciseId id
    -LocalizedText name
    -LocalizedText description
    -TrackingType trackingType
    -boolean unilateral
    -Muscle primaryMuscle
    -Set~Muscle~ secondaryMuscles
    -Set~Equipment~ equipment
    -List~MediaRef~ media
    -ExerciseSource source
    -boolean archived
    -long seq
    +archive(long seq) void
    +updateFrom(ImportedExercise, long seq) boolean
  }
  class LocalizedText {
    <<record>>
    +Map values
    +in(Language) String
  }
  class ExerciseSource {
    <<record>>
    +String sourceName
    +String sourceRecordId
    +String license
    +String attributionText
  }
  class MediaRef {
    <<record>>
    +MediaType type
    +URI url
    +int order
  }
  class CatalogFeedService {
    +changesAfter(long after, int limit) CatalogPage
    +currentSeq() long
  }
  class CatalogImportService {
    +importDataset(DatasetRef) ImportReport
  }
  CatalogExercise *-- LocalizedText
  CatalogExercise *-- ExerciseSource
  CatalogExercise *-- MediaRef
  CatalogFeedService ..> CatalogExercise
  CatalogImportService ..> CatalogExercise
```

```java
public interface CatalogFeedQuery {
    CatalogPage changesAfter(long after, int limit);   // ordered by seq, archived items included
    long currentSeq();                                   // used to build the ETag
}
public record CatalogPage(List<CatalogExercise> items, long nextCursor, boolean hasMore) {}

public interface BuiltInExerciseLookup {                // published API
    Map<ExerciseId, ExerciseTraits> traitsOf(Set<ExerciseId> ids);   // archived ones included (BR-EX-02)
}
public record ExerciseTraits(ExerciseId id, TrackingType trackingType, boolean unilateral, boolean archived) {}
```

- The feed is **public** (no token) and cacheable: `ETag: "c-<currentSeq>-<after>-<limit>"`,
  `Cache-Control: public, max-age=300`; `If-None-Match` answers `304`. Built-in exercises are not user data, and
  edge caching keeps catalog downloads off the home uplink.
- Names and descriptions are `LocalizedText` with English always present and Spanish when translated; clients fall
  back to English.
- The import runs as a one-off command (`--forma.catalog.import=<dataset>` profile) in one transaction per batch of
  200 exercises; each changed exercise takes the next value of the catalog sequence. Built-in exercises are never
  deleted, only archived (BR-OWN-03).

---

## 6. exercises

Owns custom exercises (BR-EX-01..05) and personal exercise notes (BR-EX-04). Sync units `custom_exercise` and
`exercise_note`.

```
dev.forma.exercises
  api.rest              ExerciseController (R3: search, detail, PUT, archive, restore), ExerciseNoteController (R3)
  application.port.in   SearchExercisesQuery (R3), GetExerciseQuery (R3)
  application.port.out  CustomExerciseRepository, ExerciseNoteRepository, ExerciseUsagePort, BuiltInExerciseLookup
  application.sync      CustomExerciseSyncHandler, ExerciseNoteSyncHandler
  application.service   ExerciseReferenceService (implements ExerciseReferenceApi), ExerciseSearchService (R3)
  domain                CustomExercise, ExerciseName, CustomExerciseNamePolicy, PersonalExerciseNote, NoteText
  ExercisesApi          ExerciseReferenceApi, ExerciseUsagePort (SPI implemented by training)
```

```mermaid
classDiagram
  direction TB
  class CustomExercise {
    -ExerciseId id
    -UserId owner
    -ExerciseName name
    -String description
    -TrackingType trackingType
    -boolean unilateral
    -Muscle primaryMuscle
    -Set~Muscle~ secondaryMuscles
    -Set~Equipment~ equipment
    -boolean archived
    +create(UserId, CustomExerciseSnapshot) CustomExercise$
    +replaceWith(CustomExerciseSnapshot, boolean usedInWorkout) void
    +rename(ExerciseName) void
  }
  class ExerciseName {
    <<record>>
    +String value
    +normalized() String
  }
  class CustomExerciseNamePolicy {
    +resolveCollision(ExerciseName wanted, Set~String~ activeNamesNormalized) ExerciseName
  }
  class PersonalExerciseNote {
    -UnitId id
    -UserId owner
    -ExerciseId exerciseId
    -NoteText text
    +idFor(UserId, ExerciseId) UnitId$
  }
  class CustomExerciseSyncHandler {
    +validate(UserId, CustomExerciseSnapshot, Optional) Validation
    +prepare(UserId, CustomExerciseSnapshot) CustomExerciseSnapshot
    +save(UserId, CustomExerciseSnapshot, Version) void
  }
  class ExerciseUsagePort {
    <<interface>>
    +isUsedInWorkout(UserId, ExerciseId) boolean
  }
  class ExerciseReferenceApi {
    <<interface>>
    +traitsOf(UserId, Set~ExerciseId~) Map
  }
  CustomExercise --> ExerciseName
  CustomExerciseSyncHandler ..> CustomExerciseNamePolicy
  CustomExerciseSyncHandler ..> ExerciseUsagePort
  PersonalExerciseNote ..> CustomExercise : about
```

Rules in code:
- **BR-EX-01** `CustomExercise.replaceWith` throws `ValidationException(/trackingType: locked_after_use)` when the
  tracking type or unilateral flag changes and `usedInWorkout` is true. Usage is asked through `ExerciseUsagePort`,
  implemented by `training` (a query over the user's finished workouts), so deleting the last workout that used the
  exercise unlocks it again.
- **BR-EX-05** `ExerciseName` trims and requires 1 to 80 characters. On push, `prepare` compares the normalized
  (case-folded) name with the user's other active custom exercises; if it collides, `CustomExerciseNamePolicy`
  returns `"<name> (2)"`, `"(3)"`, … (truncating the base so the result stays within 80 characters), and the
  outcome carries the stored snapshot so the device shows the new name. The R3 `PUT /exercises/{id}` answers
  `422 name_taken` instead, because the web user can fix the name immediately.
- **BR-EX-02** Archiving is the `archived` flag in the snapshot; restore re-checks the name (a restore that collides
  is renamed the same way).
- `ExerciseReferenceApi.traitsOf` merges `BuiltInExerciseLookup` with the user's own custom exercises; an ID that is
  neither is absent from the map, and callers reject the referring unit with `/…/exerciseId: unknown_exercise`
  (INV-OWN-03).

---

## 7. programs

Owns the program aggregate (BR-PROG-01..10) and the training state (active program and positions). Sync units
`program` and `training_state`.

```
dev.forma.programs
  api.rest              ProgramController (R3), TrainingStateController (R3)
  application.port.in   ListProgramsQuery, GetProgramQuery, ReplaceProgramUseCase, DeleteProgramUseCase,
                        GetTrainingStateQuery, ActivateProgramUseCase (all R3)
  application.port.out  ProgramRepository, TrainingStateRepository, ExerciseReferenceApi, PreferencesQuery,
                        ConflictSuffixCatalog
  application.sync      ProgramSyncHandler, TrainingStateSyncHandler
  application.service   ProgramCommandService (R3), TrainingStateService (R3)
  domain                Program, Week, ProgramWorkout, PlannedExercise, PlannedSet, RestSetting, SetTargets,
                        ProgramSequence, ProgramValidator, ConflictCopyFactory, TrainingState, ProgramPosition,
                        PositionRules
```

### 7.1 Domain classes

```mermaid
classDiagram
  direction TB
  class Program {
    -ProgramId id
    -UserId owner
    -String name
    -String description
    -ProgramLengthType lengthType
    -RestSetting defaultRest
    -ProgramOrigin origin
    -ProgramId conflictOfProgramId
    -List~Week~ weeks
    +fromSnapshot(UserId, ProgramSnapshot) Program$
    +toSnapshot() ProgramSnapshot
    +sequence() ProgramSequence
    +plannedExerciseIds() Set~UUID~
  }
  class Week {
    -UUID id
    -int order
    -List~ProgramWorkout~ workouts
  }
  class ProgramWorkout {
    -UUID id
    -String name
    -int order
    -List~PlannedExercise~ exercises
  }
  class PlannedExercise {
    -UUID id
    -int order
    -ExerciseId exerciseId
    -String programNote
    -RestSetting restOverride
    -List~PlannedSet~ sets
  }
  class PlannedSet {
    -UUID id
    -int order
    -SetType setType
    -SetTargets targets
  }
  class RestSetting {
    <<record>>
    +boolean enabled
    +int seconds
  }
  class SetTargets {
    <<record>>
    +Integer repsMin
    +Integer repsMax
    +Weight weight
    +BigDecimal rpe
    +Integer durationSeconds
    +Integer distanceMetres
  }
  class ProgramSequence {
    +of(Program) ProgramSequence$
    +size() int
    +indexOf(UUID programWorkoutId) OptionalInt
    +at(int index) UUID
  }
  class ProgramValidator {
    +validate(ProgramSnapshot, Map traits) Validation
  }
  class ConflictCopyFactory {
    +copyOf(ProgramSnapshot, UUID changeId, String suffix) ProgramSnapshot
  }
  class TrainingState {
    -UnitId id
    -UserId owner
    -ProgramId activeProgramId
    -Map positions
    +idFor(UserId) UnitId$
    +normalize(Set~ProgramId~ liveNonCopyPrograms) boolean
  }
  class ProgramPosition {
    <<record>>
    +ProgramId programId
    +UUID nextProgramWorkoutId
    +int nextSequenceIndex
    +PositionStatus status
  }
  class PositionRules {
    +afterCompletion(ProgramPosition, ProgramSequence, UUID completedWorkoutId, ProgramLengthType) ProgramPosition$
    +resolve(ProgramPosition, ProgramSequence, ProgramLengthType) ProgramPosition$
    +activate(ProgramSequence, UUID startWorkoutId) ProgramPosition$
    +restart(ProgramSequence) ProgramPosition$
  }
  Program "1" *-- "1..*" Week
  Week "1" *-- "0..*" ProgramWorkout
  ProgramWorkout "1" *-- "0..*" PlannedExercise
  PlannedExercise "1" *-- "0..*" PlannedSet
  PlannedExercise *-- RestSetting
  PlannedSet *-- SetTargets
  Program ..> ProgramSequence
  TrainingState "1" *-- "0..*" ProgramPosition
  PositionRules ..> ProgramPosition
  PositionRules ..> ProgramSequence
```

`PositionRules` and `ProgramSequence` are the Java equivalents of the shared position functions
([shared-domain.md §5](shared-domain.md#5-program-position-br-prog-0306-09)) and run the same test vectors. On the
server they are used by R3 activation and by `TrainingState.normalize`; in R1 the device computes positions and
the server stores them.

### 7.2 Sync handlers

```mermaid
classDiagram
  direction LR
  class SyncUnitHandler~S~ {
    <<interface>>
  }
  class ProgramSyncHandler {
    +type() UnitType
    +policy() ConflictPolicy
    +load(UserId, UnitId) Optional~ProgramSnapshot~
    +validate(UserId, ProgramSnapshot, Optional) Validation
    +save(UserId, ProgramSnapshot, Version) void
    +delete(UserId, UnitId, Version) void
    +conflictCopy(UserId, ProgramSnapshot, UUID changeId) ProgramSnapshot
  }
  class TrainingStateSyncHandler {
    +prepare(UserId, TrainingStateSnapshot) TrainingStateSnapshot
    +save(UserId, TrainingStateSnapshot, Version) void
  }
  SyncUnitHandler <|.. ProgramSyncHandler
  SyncUnitHandler <|.. TrainingStateSyncHandler
  ProgramSyncHandler ..> ProgramValidator
  ProgramSyncHandler ..> ConflictCopyFactory
  ProgramSyncHandler ..> ProgramRepository
  TrainingStateSyncHandler ..> TrainingStateRepository
  class ProgramRepository {
    <<interface>>
  }
  class TrainingStateRepository {
    <<interface>>
  }
```

```java
public interface ProgramRepository {
    Optional<Program> findById(UserId owner, ProgramId id);
    Map<ProgramId, Program> findAllById(UserId owner, Collection<ProgramId> ids);
    Set<ProgramId> findLiveNonCopyIds(UserId owner, Collection<ProgramId> ids);
    void replace(Program program, Version version);     // upsert root, diff members by ID
    void delete(UserId owner, ProgramId id);              // hard delete; the sync tombstone is kept by sync
    List<ProgramSummary> list(UserId owner);              // R3
}
public interface TrainingStateRepository {
    Optional<TrainingState> find(UserId owner);
    void replace(TrainingState state, Version version);
}
public interface ConflictSuffixCatalog { String conflictCopySuffix(Language language); } // " (conflict copy)" / " (copia en conflicto)"
```

Rules in code:
- **Validation** (`ProgramValidator`): at least one week; `order` unique and contiguous from 1 at every level
  (INV-PROG-01); every `exerciseId` resolvable through `ExerciseReferenceApi` (INV-OWN-03); targets allowed by the
  exercise's tracking type and within BR-LOG-07 ranges, `repsMin ≤ repsMax` (INV-PROG-02); rest seconds 0 to 3600.
- **Conflict copy** (BR-SYNC-03, §6.1 of the sync architecture): `ConflictCopyFactory` builds a new snapshot whose
  root ID is `UUIDv5(originalUnitId, changeId)` and whose member IDs are `UUIDv5(newRootId, oldMemberId)`, so a
  retried change produces the identical copy; name `<name><suffix>` in the owner's language truncated to the name
  limit; `origin = conflict_copy`, `conflictOfProgramId = original`.
- **Training state normalization** (`prepare`): an `activeProgramId` that is not a live, non-copy program of the
  user is cleared (INV-PROG-04, INV-PROG-07); positions for unknown programs are kept (they are weak references and
  harmless). When normalization changes anything, the push outcome returns the stored snapshot.
- Program delete (BR-PROG-08) does not touch the training state unit: the device updates training state in the same
  local transaction and pushes both units; the server's normalization covers deletions made on another device.

---

## 8. training

Owns finished workouts and skipped entries, and history queries. Sync units `workout` and `skipped_entry`. The
in-progress workout never reaches the server (BR-SYNC-09).

```
dev.forma.training
  api.rest              HistoryController, WorkoutController, SkippedEntryController (R3)
  application.port.in   HistoryQuery, GetWorkoutQuery, ReplaceWorkoutUseCase, DeleteWorkoutUseCase,
                        DeleteSkippedEntryUseCase (R3)
  application.port.out  WorkoutRepository, SkippedEntryRepository, ExerciseReferenceApi
  application.sync      WorkoutSyncHandler, SkippedEntrySyncHandler
  application.service   WorkoutHistoryService (implements WorkoutHistoryQuery), HistoryQueryService (R3)
  domain                Workout, WorkoutExercise, WorkoutSet, SetValues, SetTargets, SkippedEntry,
                        SetValueRules, FinishedWorkoutRules
  infrastructure        persistence, ExerciseUsageAdapter (implements exercises' ExerciseUsagePort)
  TrainingApi           WorkoutHistoryQuery
```

```mermaid
classDiagram
  direction TB
  class Workout {
    -WorkoutId id
    -UserId owner
    -String name
    -Instant startedAt
    -Instant finishedAt
    -int utcOffsetMinutes
    -Instant lastActivityAt
    -boolean autoFinished
    -String note
    -UUID programId
    -UUID programWorkoutId
    -String programNameSnapshot
    -Integer defaultRestSeconds
    -List~WorkoutExercise~ exercises
    +fromSnapshot(UserId, WorkoutSnapshot) Workout$
    +toSnapshot() WorkoutSnapshot
    +exerciseIds() Set~ExerciseId~
  }
  class WorkoutExercise {
    -UUID id
    -int order
    -ExerciseId exerciseId
    -UUID plannedExerciseId
    -String programNoteSnapshot
    -String note
    -Integer restSeconds
    -List~WorkoutSet~ sets
  }
  class WorkoutSet {
    -UUID id
    -int order
    -SetType setType
    -Instant doneAt
    -boolean toFailure
    -SetValues values
    -SetTargets targets
  }
  class SetValues {
    <<record>>
    +Weight weight
    +BigDecimal rpe
    +Integer reps
    +Integer repsLeft
    +Integer repsRight
    +Integer durationSeconds
    +Integer durationLeftSeconds
    +Integer durationRightSeconds
    +Integer distanceMetres
  }
  class SetValueRules {
    +validateDone(SetValues, ExerciseTraits) Validation$
  }
  class FinishedWorkoutRules {
    +validate(WorkoutSnapshot, Map traits) Validation$
  }
  class SkippedEntry {
    -UnitId id
    -UserId owner
    -UUID programId
    -UUID programWorkoutId
    -String programNameSnapshot
    -String programWorkoutNameSnapshot
    -Instant skippedAt
    -int utcOffsetMinutes
  }
  Workout "1" *-- "1..*" WorkoutExercise
  WorkoutExercise "1" *-- "1..*" WorkoutSet
  WorkoutSet *-- SetValues
  FinishedWorkoutRules ..> SetValueRules
```

```java
public interface WorkoutRepository {
    Optional<Workout> findById(UserId owner, WorkoutId id);
    Map<WorkoutId, Workout> findAllById(UserId owner, Collection<WorkoutId> ids);
    void replace(Workout workout, Version version);
    void delete(UserId owner, WorkoutId id);
    boolean existsWithExercise(UserId owner, ExerciseId exerciseId);   // backs ExerciseUsagePort
    Slice<HistoryItem> history(UserId owner, HistoryCursor cursor, int limit);   // R3, includes skipped entries
}
public interface WorkoutHistoryQuery {                                  // published API, used by records (R3)
    Stream<CountedSetRow> countedSets(UserId owner, ExerciseId exerciseId);   // done working and drop sets
}
```

Rules in code (`FinishedWorkoutRules`, the server-side check of what the device already enforced):
- at least one exercise, every exercise has at least one set, every set is done (INV-LOG-05, BR-LOG-08);
- `startedAt ≤ finishedAt`; `finishedAt = lastActivityAt` when `autoFinished` (INV-LOG-06, 07);
- each set uses only the fields of its exercise's tracking type and unilateral flag, with BR-LOG-07 ranges and
  steps (`SetValueRules`, the Java equivalent of the shared value rules, INV-LOG-04, 08);
- every `exerciseId` resolvable (INV-OWN-03). Program references are weak and are not checked (INV-SYNC-04).

A violation yields the sync outcome `rejected` with the violations, not a failed batch
([sync-architecture §5.3](../04-architecture/sync-architecture.md#53-server-algorithm)).

---

## 9. sync

Owns the protocol: per-user sequence, change feed, batch idempotency, conflict policies, sync log, devices and
tombstone purge (BR-SYNC-01..09). It owns no training data.

```
dev.forma.sync
  api.rest              SyncController (POST /sync/push, GET /sync/pull)
  application.port.in   PushSyncBatchUseCase, PullChangesUseCase
  application.port.out  UserSyncStateRepository, SyncChangeRepository, SyncBatchRepository, SyncLogRepository,
                        DeviceRepository, SnapshotJson
  application.service   PushBatchService, ChangeApplier, PullChangesService, UnitWriteService, TombstonePurgeJob,
                        HandlerRegistry
  domain                ChangeRequest, UnitState, ConflictPolicy (+ implementations), Resolution, Outcome,
                        PushRank
  spi                   SyncUnitHandler, UnitSnapshot, ConflictPolicyType
  SyncApi               UnitWriteApi (R3 resource writes)
```

### 9.1 Domain and application classes

```mermaid
classDiagram
  direction TB
  class PushBatchService {
    +push(UserId, PushBatchCommand) PushBatchResult
  }
  class ChangeApplier {
    +apply(UserId, ChangeRequest, BatchContext) ChangeResult
  }
  class PullChangesService {
    +pull(UserId, UUID deviceId, long after, int limit) PullPage
  }
  class UnitWriteService {
    +write(UserId, ChangeRequest) ChangeResult
  }
  class HandlerRegistry {
    +handlerFor(UnitType) SyncUnitHandler
  }
  class ChangeRequest {
    <<record>>
    +UUID changeId
    +UnitType unitType
    +UnitId unitId
    +Operation operation
    +Version baseVersion
    +boolean recovery
    +JsonNode snapshot
  }
  class UnitState {
    <<sealed>>
    Absent
    Live
    Tombstone
  }
  class ConflictPolicy {
    <<interface>>
    +resolve(UnitState current, ChangeRequest change) Resolution
  }
  class ServerKeepsWithCopyPolicy
  class LastArrivalWinsPolicy
  class Resolution {
    <<sealed>>
    Apply
    ApplyReplacingServer
    KeepServerCreateCopy
    Restore
    Delete
    DeleteSuperseded
    AlreadyDeleted
  }
  class Outcome {
    <<enumeration>>
    APPLIED
    APPLIED_REPLACED_SERVER
    KEPT_SERVER_CREATED_COPY
    RESTORED
    DELETE_SUPERSEDED
    ALREADY_DELETED
    DUPLICATE
    REJECTED
  }
  PushBatchService --> ChangeApplier
  UnitWriteService --> ChangeApplier
  ChangeApplier --> HandlerRegistry
  ChangeApplier ..> ConflictPolicy
  ConflictPolicy <|.. ServerKeepsWithCopyPolicy
  ConflictPolicy <|.. LastArrivalWinsPolicy
  ConflictPolicy ..> Resolution
  ChangeApplier ..> Outcome
  PullChangesService --> HandlerRegistry
```

`ChangeApplier` is shared by push and by the R3 resource endpoints (`UnitWriteService`), so a web `PUT` and a device
push follow exactly the same rules. Policies are strategies selected by the handler's `policy()`; the edit-versus-
delete matrix ([sync-architecture §6.3](../04-architecture/sync-architecture.md#63-edit-versus-delete-br-sync-04))
is implemented once in an abstract `BaseConflictPolicy`, and the two subclasses differ only in "newer version,
upsert".

### 9.2 Ports and SPI

```java
// spi: implemented by data-owning modules
public interface UnitSnapshot { UUID id(); }

public interface SyncUnitHandler<S extends UnitSnapshot> {
    UnitType type();
    Class<S> snapshotType();
    ConflictPolicyType policy();                          // SERVER_KEEPS_WITH_COPY or LAST_ARRIVAL_WINS
    int pushRank();                                        // 1 preferences, custom_exercise ... 5 workout, skipped_entry
    Optional<S> load(UserId owner, UnitId id);
    Map<UnitId, S> loadAll(UserId owner, Collection<UnitId> ids);   // pull pages, one query per type
    Validation validate(UserId owner, S snapshot, Optional<S> current);
    default S prepare(UserId owner, S snapshot, Optional<S> current) { return snapshot; } // server-side normalization
    void save(UserId owner, S snapshot, Version version);
    void delete(UserId owner, UnitId id, Version version);
    default S conflictCopy(UserId owner, S snapshot, UUID changeId) {
        throw new UnsupportedOperationException(type() + " has no conflict copies");
    }
    default S upgrade(JsonNode snapshot, int schemaVersion, Optional<S> current) { // older snapshot schema
        throw new UnsupportedSchemaVersionException(type(), schemaVersion);
    }
}

// application.port.in
public interface PushSyncBatchUseCase {
    PushBatchResult push(UserId user, PushBatchCommand command);
}
public record PushBatchCommand(UUID batchId, UUID deviceId, int schemaVersion, String requestHash,
                               List<ChangeRequest> changes) {}
public record ChangeResult(UUID changeId, UnitType unitType, UnitId unitId, Outcome outcome, Version version,
                           Optional<UnitSnapshot> snapshot, Optional<CopyResult> copy, List<FieldViolation> rejection) {}
public interface PullChangesUseCase {
    PullPage pull(UserId user, UUID deviceId, long after, int limit);
}

// application.port.out
public interface UserSyncStateRepository {
    UserSyncState lockForUpdate(UserId user);              // SELECT ... FOR UPDATE, created on first use
    void save(UserSyncState state);                         // last_seq, purge horizon, epoch
}
public interface SyncChangeRepository {
    Optional<SyncChangeRow> findForUpdate(UnitType type, UnitId id);   // any owner: used for the owner check
    void upsert(SyncChangeRow row);                          // user, type, id, seq, deleted, lastChangeId
    List<SyncChangeRow> pageAfter(UserId user, long after, int limit);
    int purgeTombstones(UserId user, long upToSeq, Instant olderThan);
}
public interface SyncBatchRepository {
    Optional<StoredBatch> find(UserId user, UUID batchId);
    void save(UserId user, UUID batchId, String requestHash, String responseJson, Instant at);
}
public interface SyncLogRepository {
    void append(SyncLogEntry entry);   // REPLACED, REJECTED or COPIED snapshot, both versions, device, batch, reason
}
public interface DeviceRepository {
    void recordAck(UserId user, UUID deviceId, long ackSeq, Instant at);
    OptionalLong minAckSeqOfActiveDevices(UserId user);
}
```

### 9.3 Transactions and failure handling

| Operation | Boundary | Isolation and locking |
|---|---|---|
| Push batch | One transaction for the whole batch (BR-SYNC-06) | `READ COMMITTED`; `user_sync_state` row locked `FOR UPDATE` first, then each `sync_change` row `FOR UPDATE`; lock order is fixed (user → units in push-rank order, then unit ID) so concurrent requests cannot deadlock |
| Batch replay | No write transaction | A stored `sync_batch` with the same hash returns its response; a different hash returns `422 idempotency_key_reused` |
| Pull page | One read-only transaction plus a separate short write of the device's acknowledged cursor | `REPEATABLE READ` so the page and its snapshots are consistent |
| R3 resource write | One transaction per request through `UnitWriteService` | Same locks as push |
| Tombstone purge | One transaction per user, nightly | Skips users whose `user_sync_state` row is locked (`SKIP LOCKED`) |

Business-rule violations become `REJECTED` results (snapshot written to `sync_log`); handler exceptions that are not
`DomainException`s, database errors and timeouts roll back the batch and answer `5xx`. A change whose unit exists
under another user aborts the batch with `404 not_found` and a security log event (NFR-06).

---

## 10. notification

Composes and sends localized emails (EN, ES) through SMTP. It reacts to identity's events and never stores tokens.

```
dev.forma.notification
  application.service   AuthEmailListener (@ApplicationModuleListener), EmailComposer
  application.port.out  EmailSender, TemplateRenderer, AuthLinkIssuer (identity API), UserProfileQuery (identity),
                        PreferencesQuery (account)
  domain                EmailMessage, EmailTemplate, Recipient
  infrastructure        smtp (SpringMailEmailSender), templates (ThymeleafTemplateRenderer)
```

```mermaid
classDiagram
  direction LR
  class AuthEmailListener {
    +on(UserRegistered) void
    +on(VerificationEmailRequested) void
    +on(PasswordResetRequested) void
    +on(EmailChangeRequested) void
    +on(PasswordChanged) void
  }
  class EmailComposer {
    +compose(EmailTemplate, Recipient, Map model) EmailMessage
  }
  class EmailSender {
    <<interface>>
    +send(EmailMessage) void
  }
  class AuthLinkIssuer {
    <<interface>>
    +issueVerificationLink(UserId) IssuedLink
    +issuePasswordResetLink(UserId) IssuedLink
    +issueEmailChangeLink(UserId) IssuedLink
  }
  AuthEmailListener --> AuthLinkIssuer
  AuthEmailListener --> EmailComposer
  AuthEmailListener --> EmailSender
```

- Identity's events carry IDs only. Spring Modulith's event publication registry stores each publication in the
  same transaction as the business change and redelivers it until the listener completes, so no email is lost when
  the server restarts. The listener asks identity for a **fresh** single-use link at send time (which supersedes
  older links, BR-ACC-07); a redelivery therefore sends a valid link and no raw token is ever persisted.
- The language is the user's preference (`PreferencesQuery`), falling back to the registration language.
- SMTP failures throw, so the publication stays incomplete and is retried with backoff (1, 5, 15 minutes, then
  hourly for 24 hours).

---

## 11. Error mapping to problem+json

All errors leave through `ProblemDetailsAdvice` (`@RestControllerAdvice` extending
`ResponseEntityExceptionHandler`), which builds RFC 9457 bodies with `type`, `title`, `status`, `detail`,
`instance`, `code`, `traceId` and, where relevant, `errors[]` and extensions
([api-design §6](../04-architecture/api-design.md#6-error-model)).

| Exception | Status | `code` | Extensions |
|---|---|---|---|
| `HttpMessageNotReadableException`, unknown property, type mismatch | 400 | `malformed_request` | `errors[]` with the pointer when known |
| `MethodArgumentNotValidException` (generated Bean Validation) | 422 | `validation_failed` | `errors[]`: `NotNull`→`required`, `Size`→`too_long`/`too_short`, `Pattern`/`Email`→`invalid_format`, `Min`/`Max`/`DecimalMin`/`DecimalMax`→`out_of_range` |
| `ValidationException` (domain) | 422 | `validation_failed` | `errors[]` with domain codes (`password_too_common`, `name_taken`, `locked_after_use`, `invalid_step`, …) |
| `AuthenticationFailedException` | 401 | `invalid_credentials`, `unauthenticated`, `token_expired`, `session_expired`, `session_revoked` | `WWW-Authenticate: Bearer` |
| `EmailNotVerifiedException` | 403 | `email_not_verified` | |
| `AccessDeniedException` | 403 | `forbidden` | |
| `NotFoundException` (also for other users' resources) | 404 | `not_found` | |
| `EmailInUseException` | 409 | `email_in_use` | |
| `ProgramConflictException` (R3 `PUT /programs`) | 409 | `program_conflict` | `currentVersion`, `conflictCopyId` |
| `LinkException` | 410 | `link_expired`, `link_used` | |
| `PayloadTooLargeException` | 413 | `payload_too_large` | `maxBytes` |
| `IdempotencyKeyReusedException` | 422 | `idempotency_key_reused` | |
| `UnsupportedAppVersionException` (from `AppVersionFilter`) | 426 | `app_update_required` | `minimumVersion` |
| `PreconditionRequiredException` | 428 | `precondition_required` | |
| `RateLimitExceededException`, `SignInLockedException` | 429 | `rate_limited`, `sign_in_locked` | `retryAfterSeconds` + `Retry-After` |
| `MaintenanceModeException` | 503 | `maintenance` | `Retry-After` |
| any other `Throwable` | 500 | `internal_error` | nothing but `traceId` |

Domain code never chooses HTTP statuses; it throws `DomainException` subclasses carrying an `ErrorCode`, and only the
advice maps codes to statuses. Inside a sync batch the same exceptions are caught by `ChangeApplier` and turned into
`REJECTED` results instead.

---

## 12. Transaction boundary summary

| Layer | Rule |
|---|---|
| Controllers | Never transactional |
| Application services | `@Transactional` on each use-case method; read-only queries `@Transactional(readOnly = true)` |
| Sync handlers | Join the caller's transaction (`MANDATORY`), so a handler cannot be called outside a push or resource write |
| Event listeners | `@ApplicationModuleListener` = after commit, own transaction, asynchronous, persisted publication |
| Scheduled jobs | One transaction per user or per batch of rows, so a failure affects only that slice |

---

## 13. Later releases

| Release | Module changes | Design impact |
|---|---|---|
| R2 | `body` module: `BodyEntry` aggregate, `BodyEntrySyncHandler` (last-arriving wins, push rank 1) | One handler bean, one snapshot schema; no change to `sync` |
| R3 | `records` module (`RecordsCalculator`, `RecordsQueryService` over `WorkoutHistoryQuery`); resource controllers in exercises, programs, training using `UnitWriteApi`; `publishing` module (`PublicProgram` snapshot aggregate, likes, reports); account export and deletion (`UserDataEraser` SPI in each module) | Web writes reuse `ChangeApplier`; `ETag`/`If-Match` map to `Version` |
| R4 | `coaching` (trainer links, `ProgramDelivery` creating program copies through `ProgramSyncHandler.save` in the trainee's account) and `administration` (aggregate statistics only, BR-OWN-07); `AccessPolicy` component in `platform.security` deciding "may actor A read user B" | Handlers gain no new methods; reads of a trainee's data go through `AccessPolicy` |
| R5 | `social` module (follows, profile visibility) | No change to training modules |
| R6 | `identity` adds OpenID Connect sign-in providers (`ExternalIdentity` entity); `billing` and `entitlements` modules; `EntitlementPolicy` checked in application services | Data model unchanged (NFR-17) |
