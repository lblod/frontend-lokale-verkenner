import Controller from '@ember/controller';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';
import { filterRelatedOrganizations } from 'frontend-lokale-verkenner/utils/filter-related-organizations';

export default class OrganizationsOrganizationRelatedOrganizationsIndexController extends Controller {
  queryParams = [
    'sort',
    'page',
    'size',
    'organizationStatus',
    'selectedRoleLabel',
    'startDate',
    'endDate',
    'activeRelationsOnly',
  ];

  @tracked sort = 'name';
  @tracked page = 0;
  // The table sorts and filters these rows itself and cannot paginate a plain
  // array, so it needs them all.
  @tracked size = 500;
  @tracked organizationStatus = true;
  @tracked selectedRoleLabel;
  @tracked startDate;
  @tracked endDate;
  @tracked activeRelationsOnly = true;

  get hasActiveFilter() {
    return Boolean(
      this.selectedRoleLabel ||
      this.startDate ||
      this.endDate ||
      !this.activeRelationsOnly ||
      !this.organizationStatus,
    );
  }

  get filteredRelatedOrganizations() {
    const rows = this.relatedOrganizations;

    return (
      rows &&
      filterRelatedOrganizations(rows, {
        activeRelationsOnly: this.activeRelationsOnly,
        startDate: toDate(this.startDate),
        endDate: toDate(this.endDate),
      })
    );
  }

  /**
   * The rows of the current load only, so a sort or filter never shows rows of
   * the previous one. `undefined` until a load succeeds: the table then shows
   * no rows and no pagination.
   */
  get relatedOrganizations() {
    const load = this.model.loadMembershipsTaskInstance;
    return load?.isSuccessful ? load.value : undefined;
  }

  /**
   * `isRunning` misses a queued or cancelled load, so key on the outcome: only
   * a load that produced rows or an error is settled.
   */
  get showTableLoader() {
    const load = this.model.loadMembershipsTaskInstance;
    return Boolean(load) && !load.isSuccessful && !load.isError;
  }

  get hasErrored() {
    return this.model.loadMembershipsTaskInstance?.isError;
  }

  reset() {
    this.selectedRoleLabel = undefined;
    this.startDate = undefined;
    this.endDate = undefined;
    this.activeRelationsOnly = true;
    this.organizationStatus = true;
  }

  @action resetFilters() {
    this.page = 0;
    this.sort = 'name';
    this.reset();
  }
}

function toDate(value) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
}
