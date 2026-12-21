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

  /**
   * The loaded memberships: the fresh result once the load finished, or the
   * previously loaded rows while a new load is running, so the table keeps
   * showing data instead of reloading the page.
   */
  get relatedOrganizations() {
    const load = this.model.loadMembershipsTaskInstance;
    return load?.isFinished
      ? (load.value ?? [])
      : (this.model.loadedRelatedOrganizations ?? []);
  }

  get filteredRelatedOrganizations() {
    return filterRelatedOrganizations(this.relatedOrganizations, {
      activeRelationsOnly: this.activeRelationsOnly,
      startDate: toDate(this.startDate),
      endDate: toDate(this.endDate),
    });
  }

  get showTableLoader() {
    return this.model.loadMembershipsTaskInstance.isRunning;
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
