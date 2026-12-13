# Lighthouse Group Security Specification (Phase 0)

## Data Invariants
1. **No Gmail / Google Admin Access**: Google Sign-In accounts (including any Gmail address) NEVER receive automatic admin privileges. Admin access requires signing in with an assigned `password` credential whose UID exists in `/admins/{uid}` with `active == true`.
2. **Strict Admin Allowlist (No Client Self-Bootstrap)**: Creating documents on `/admins/{uid}` is strictly restricted to active existing admins (`isAdmin()`). Initial/primary admin accounts are provisioned directly in Firebase Console (`Authentication → Users` + Firestore `admins/{uid}`), and `/admin` exposes Sign In only.
3. **Verified Customer Identity**: Customers may authenticate via verified Google email (`email_verified == true`) or verified Firebase Phone OTP (`sign_in_provider == 'phone'` with verified `phone_number`). Self-created `/users/{uid}` profiles cannot escalate `role` to `admin` or `agent`.
4. **PII & Query Isolation**: Enquiries, visits, seller submissions, notifications, favourites, and user profiles enforce owner, assigned-agent, or active-admin checks directly in `allow get` and `allow list`.
5. **Immutable Audit & Terminal State Protection**: `createdAt`, `customerId`, and `userId` are immutable; closed enquiries and completed/cancelled visits cannot be altered by agents.

## The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. Google user signing in with `lighthousegroup27@gmail.com` attempts to create/delete `/properties/{id}`.
2. Unverified or arbitrary password user not listed in `/admins` attempts to read `/enquiries` or create `/admins/{uid}`.
3. Disabled admin (`/admins/{uid}.active == false`) attempts to update `/properties/{id}` or assign a new admin.
4. Customer creates `/users/{uid}` with `role: 'admin'` or `role: 'agent'` via self-registration.
5. Phone user attempts to create `/users/{otherUid}` with mismatched `phone` or `uid`.
6. Customer injects ghost field `isAdmin: true` in `/users/{uid}` or `/enquiries/{id}`.
7. Unauthenticated user attempts `list` on `/users`, `/enquiries`, `/visits`, or `/admins`.
8. Customer reads `/properties/{draftId}` where `listingStatus == 'Draft'`.
9. Customer creates `/enquiries/{id}` with pre-populated `assignedAgentId` or `notes.size() > 0`.
10. Agent attempts to update a `Closed` enquiry or a `Completed` visit.
11. Customer reads or deletes another customer's `/favourites/{otherUid_propId}`.
12. Non-primary or self admin attempts to delete their own `/admins/{uid}` document or deactivate a primary admin.
