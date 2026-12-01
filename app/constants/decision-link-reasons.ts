/**
 * The code list of reasons a besluit link is missing, and the two concepts
 * the forms offer: the requester knows a link exists but not which one, or no
 * link is available. Published by the migration
 * 20261130120000-add-decision-link-reasons.ttl of the backend.
 */

export const DECISION_LINK_REASON_SCHEME_ID =
  'b1b21fe2-3038-4277-8ec6-9104ca532e32';

export const DECISION_LINK_REASON = {
  UNKNOWN: '9822ec14-36d1-45ba-b6e8-0909076b9160',
  NONE: 'fbcfdbdd-7839-4c10-ae33-a89934f78ec7',
} as const;
