import {
  KIND,
  STATUS,
} from 'frontend-organization-portal/constants/change-requests';

// The API sorts by creation, so select by apply time across all result pages.
export async function getLastEdited(
  changeRequests,
  {
    organization,
    aggregates = [],
    detailAggregates = [],
    recordIds = [],
    recordTypes = [],
  },
) {
  const records = new Set(recordIds.filter(Boolean));
  const types = new Set(recordTypes);
  const candidates = [];
  let latest = null;
  let page = 0;
  let hasNext;

  do {
    const { requests, links } = await changeRequests.list({
      target: organization,
      kind: Object.values(KIND).join(','),
      status: STATUS.APPLIED,
      size: 100,
      page,
    });

    for (const request of requests) {
      const { aggregate, steps } = request.attributes;
      // Requests from before the validation flow recorded approval as the apply step.
      const date =
        request.attributes['applied-at'] ??
        steps?.findLast((step) => step.status === STATUS.APPROVED)?.at;
      const time = Date.parse(date);
      if (!Number.isFinite(time)) continue;

      if (aggregates.includes(aggregate)) {
        if (!latest || time > latest.time) latest = { date, time };
      } else if (
        detailAggregates.includes(aggregate) &&
        (records.size || types.size)
      ) {
        candidates.push({ id: request.id, date, time });
      }
    }
    hasNext = Boolean(links.next);
    page += 1;
  } while (hasNext);

  candidates.sort((a, b) => b.time - a.time);
  for (const { id, date, time } of candidates) {
    if (latest && time <= latest.time) break;
    const { attributes } = await changeRequests.find(id);
    if (
      attributes.operations?.some(
        ({ data }) => records.has(data.id) || types.has(data.type),
      )
    ) {
      return date;
    }
  }

  return latest?.date ?? null;
}
