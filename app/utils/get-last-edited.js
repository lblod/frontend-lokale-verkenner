import { STATUS } from 'frontend-organization-portal/constants/change-requests';

export function appliedAt({ attributes }) {
  const date = attributes['applied-at'];
  if (date != null) return date;
  if (attributes.status !== STATUS.APPLIED) return undefined;

  // Before the validation flow, approval was recorded as the apply step.
  const approval = attributes.steps?.findLast(
    (step) => step.status === STATUS.APPROVED,
  );
  return approval?.at;
}

export function getLastEdited(requests) {
  let latest = null;
  let latestTime = -Infinity;

  for (const request of requests) {
    const date = appliedAt(request);
    const time = Date.parse(date);
    if (time > latestTime) {
      latest = { date, request };
      latestTime = time;
    }
  }

  return latest;
}
