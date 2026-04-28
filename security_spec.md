# Korlyn Security Specification

## 1. Data Invariants
- A worker must have a valid name, skill keyword, and phone number.
- Location must be a geo-coordinate object with `lat` and `lng`.
- Users can only read their own private profiles, but anyone can read public worker descriptors (for discovery).

## 2. The "Dirty Dozen" Payloads (Anti-Patterns to block)

### Payload 1: Unauthorized Profile Hijack (User)
- **Goal:** Update another user's profile.
- **Data:** `{ "name": "Hacker" }` targeting `/users/someone_else`.
- **Expected:** `PERMISSION_DENIED`.

### Payload 2: Massive ID Poisoning
- **Goal:** Create worker with a 2KB string as ID.
- **Expected:** `PERMISSION_DENIED` via `isValidId()`.

### Payload 3: Role Escalation
- **Goal:** User changing their own role to 'admin' (if we had one).
- **Expected:** Blocked by `affectedKeys()` check.

### Payload 4: Invalid Skill Type
- **Goal:** Setting `skill` to a Boolean.
- **Expected:** Blocked by `isValidWorker()`.

### Payload 5: Location Spoofing (Out of bounds)
- **Goal:** Setting `lat` to 500.
- **Expected:** Blocked by boundary checks.

### Payload 6: Missing Required Fields
- **Goal:** Create worker without a phone number.
- **Expected:** Blocked by `hasAll()`.

### Payload 7: Shadow Field Injection
- **Goal:** Adding `isVerified: true` to a worker create.
- **Expected:** Blocked by `size()` check on keys.

### Payload 8: Future Timestamp
- **Goal:** Setting `createdAt` to one week in the future.
- **Expected:** Blocked by `request.time` comparison.

### Payload 9: Empty Name
- **Goal:** Setting name to `""`.
- **Expected:** `size() > 0` check fails.

### Payload 10: Anonymous Write (if blocked)
- **Goal:** Writing without auth.
- **Expected:** `request.auth != null` fails.

### Payload 11: Rating Manipulation
- **Goal:** Setting rating to 10.0.
- **Expected:** `rating <= 5.0` check fails.

### Payload 12: Invalid ID Characters
- **Goal:** Using `/` or special chars in doc ID.
- **Expected:** `matches()` Regex check fails.

## 3. Test Runner Concept
The `firestore.rules` will be validated against these scenarios.
