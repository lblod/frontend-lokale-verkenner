import {
  KIND,
  STATUS,
  isOrganizationType,
} from 'frontend-organization-portal/constants/change-requests';
import { appliedAt } from './get-last-edited';

export function pageOperations(
  request,
  { recordIds = [], recordTypes = [], organizationRelationships = [] },
) {
  const matches = [];
  for (const operation of request.attributes.operations ?? []) {
    const { data } = operation;
    const matchesId = data.id && recordIds.includes(data.id);
    if (matchesId || recordTypes.includes(data.type)) {
      matches.push(operation);
      continue;
    }

    if (!isOrganizationType(data.type)) continue;

    const relationships = matchingOrganizationRelationships(
      data.relationships ?? {},
      recordIds,
      organizationRelationships,
    );
    if (Object.keys(relationships).length) {
      matches.push({
        ...operation,
        data: { id: data.id, type: data.type, relationships },
      });
    }
  }
  return matches;
}

function matchingOrganizationRelationships(relationships, recordIds, names) {
  const matches = {};
  for (const [name, relationship] of Object.entries(relationships)) {
    const relatedId = relationship.data?.id;
    const isPagePrimarySite =
      name === 'primary-site' && relatedId && recordIds.includes(relatedId);
    if (names.includes(name) || isPagePrimarySite) {
      matches[name] = relationship;
    }
  }
  return matches;
}

export async function listPageChangeCandidates(
  changeRequests,
  { organization, directAggregates = [], recordCheckAggregates = [] },
) {
  const candidates = new Map();
  let page = 0;
  let next;

  do {
    const { requests, links } = await changeRequests.list({
      target: organization,
      kind: Object.values(KIND).join(','),
      status: STATUS.APPLIED,
      size: 100,
      page,
    });
    for (const request of requests) {
      const { aggregate } = request.attributes;
      const matchesPage = directAggregates.includes(aggregate);
      const needsRecordCheck =
        !matchesPage && recordCheckAggregates.includes(aggregate);
      if (!matchesPage && !needsRecordCheck) continue;

      const time = Date.parse(appliedAt(request));
      if (Number.isFinite(time)) {
        candidates.set(request.id, {
          request,
          time,
          matchesPage,
          needsRecordCheck,
        });
      }
    }
    next = links.next;
    page += 1;
  } while (next);

  // The API sorts by creation time. The page shows when changes were applied.
  return [...candidates.values()].sort((a, b) => b.time - a.time);
}

export async function findPageChanges(
  changeRequests,
  candidates,
  options,
  limit,
) {
  const matches = [];
  for (const candidate of candidates) {
    // Reuse record checks from the date lookup when the modal opens.
    if (candidate.needsRecordCheck) {
      const request = await changeRequests.find(candidate.request.id);
      candidate.matchesPage = pageOperations(request, options).length > 0;
      candidate.needsRecordCheck = false;
      if (candidate.matchesPage) candidate.request = request;
    }
    if (!candidate.matchesPage) continue;

    matches.push(candidate.request);
    if (matches.length === limit) break;
  }
  return matches;
}
