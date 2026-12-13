# Lighthouse Group — Security Specification (Phase 0)

## Data Invariants
1. **Default Deny**: All unmatched Firestore paths are denied by `match /{document=**} { allow read, write: if false; }`.
2. **Verified Identity**: All authenticated writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Admin Boundary**: Only `lighthousegroup27@gmail.com` (verified) or UIDs present in `/admins/{uid}` satisfy `isAdmin()`. Self-promotion via `/users/{uid}` `role` field or `/admins/{uid}` writes is strictly blocked.
4. **Property Catalogue Integrity**: Active/Sold/Unavailable properties are publicly readable; Draft listings and all create/update/delete operations are restricted to `isAdmin()`.
5. **Enquiry & Visit Ownership**: Customers can create enquiries/visits only with `customerId == request.auth.uid`, initial non-escalated status, and server timestamps (`request.time`). Visits must reference an existing `properties/{propertyId}` document.
6. **Agent Tiered Updates**: Assigned active agents (`assignedAgentEmail == request.auth.token.email`) may update only `status`, `notes`, `followUpDate`, `preferredDate`, `preferredTime`, and `updatedAt` (with `updatedAt == request.time`), never reassigning ownership or `customerId`. Completed visits are locked against non-admin edits.
7. **PII Isolation**: User profiles, enquiries, visits, seller submissions, and notifications enforce owner-or-admin-or-assigned-agent read/list rules; blanket `isSignedIn()` reads/lists on PII are prohibited.
8. **Temporal Integrity & Bounded Arrays**: Every create/update validates `createdAt == request.time` / `updatedAt == request.time`, and every array (`images`, `amenities`, `notes`, `cities`) and string enforces explicit `.size()` bounds.

## The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Role on User Create**: `POST /users/{uid}` with `{ role: 'admin', ... }` -> DENIED.
2. **Role Escalation on User Update**: `PATCH /users/{uid}` changing `role` from `'customer'` to `'admin'` -> DENIED.
3. **Ghost Field Injection ("Shadow Update")**: `POST /properties/{id}` or `PATCH /enquiries/{id}` adding `{ isVerified: true }` -> DENIED (`hasOnly` check).
4. **Unverified Email Admin Spoof**: Token with `email == 'lighthousegroup27@gmail.com'` and `email_verified == false` -> DENIED.
5. **Path ID Poisoning**: `POST /properties/<1500-char string>` or invalid chars (`foo/bar`) -> DENIED (`isValidId`).
6. **Non-Admin Property Creation**: Customer creating a document in `/properties/{id}` -> DENIED.
7. **Draft Listing Read Leak**: Unauthenticated user reading `/properties/{id}` where `listingStatus == 'Draft'` -> DENIED.
8. **Cross-Customer Enquiry Read/List (PII Leak)**: Customer A reading/listing Customer B's `/enquiries` or `/visits` -> DENIED.
9. **Orphan Visit Creation**: Creating `/visits/{id}` with non-existent `propertyId` -> DENIED (`exists` check).
10. **Client-Forged Timestamp**: Creating `/enquiries/{id}` with past `createdAt` instead of `request.time` -> DENIED.
11. **Terminal Visit Mutation**: Assigned agent modifying a `/visits/{id}` already in `status == 'Completed'` -> DENIED.
12. **Unbounded Array / Type Poisoning**: Creating `/properties/{id}` with `images` > 10 items or numeric `title` -> DENIED.
