import { RELATION_STATUS } from 'frontend-organization-portal/utils/relation-status';

/**
 * Filter the rows of the related organizations table on the relation status
 * and on the start and end date of the relation. A row passes when its
 * relation is active (if requested) and when its start resp. end date falls on
 * the selected day. Unset filters pass every row through.
 */
export function filterRelatedOrganizations(
  rows,
  { activeRelationsOnly, startDate, endDate } = {},
) {
  return rows.filter(
    (row) =>
      (!activeRelationsOnly ||
        row.relationStatus?.id === RELATION_STATUS.ACTIVE.id) &&
      (!startDate || isSameDay(row.startDate, startDate)) &&
      (!endDate || isSameDay(row.endDate, endDate)),
  );
}

function isSameDay(date, day) {
  return (
    date != null &&
    date.getFullYear() === day.getFullYear() &&
    date.getMonth() === day.getMonth() &&
    date.getDate() === day.getDate()
  );
}
