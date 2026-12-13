/**
 * Security Rules Verification Spec for Lighthouse Group (Dirty Dozen Payloads)
 * Designed for @firebase/rules-unit-testing against Firestore Emulator.
 */
export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Self-assigned admin role on user registration',
    collection: 'users',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Role escalation via user profile update',
    collection: 'users',
    op: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Ghost field injection (Shadow Update)',
    collection: 'enquiries',
    op: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Unverified email spoof of bootstrapped admin',
    collection: 'properties',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Oversized/malformed document ID poisoning',
    collection: 'properties',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Customer attempting to create property listing',
    collection: 'properties',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Public user attempting to read Draft property',
    collection: 'properties',
    op: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Customer A reading Customer B enquiry PII',
    collection: 'enquiries',
    op: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Visit referencing non-existent propertyId',
    collection: 'visits',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Client-forged createdAt timestamp not equal to request.time',
    collection: 'enquiries',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Non-admin mutating Completed visit status',
    collection: 'visits',
    op: 'update',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Unbounded images array or invalid title type',
    collection: 'properties',
    op: 'create',
    expected: 'PERMISSION_DENIED',
  },
] as const;
