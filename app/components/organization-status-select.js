import Component from '@glimmer/component';
import { service } from '@ember/service';
import { task } from 'ember-concurrency';
import { findAll } from '@warp-drive/legacy/compat/builders';
import { ORGANIZATION_STATUS } from 'frontend-organization-portal/models/organization-status-code';

export default class OrganizationStatusSelectComponent extends Component {
  @service store;

  constructor() {
    super(...arguments);

    this.loadOrganizationStatusesTask.perform();
  }

  get selectedOrganizationStatus() {
    if (typeof this.args.selected === 'string') {
      return this.findOrganizationStatusById(this.args.selected);
    }

    return this.args.selected;
  }

  findOrganizationStatusById(id) {
    if (this.loadOrganizationStatusesTask.isRunning) {
      return null;
    }

    let organizationStatuses = this.loadOrganizationStatusesTask.last.value;
    return organizationStatuses.find((status) => status.id === id);
  }

  loadOrganizationStatusesTask = task(async () => {
    // Wait for the list from the backend: the store may already hold one
    // status (the route of the creation form loads "Actief" to prefill the
    // field), and findAll would then answer with only that one.
    const { content: statuses } = await this.store.request(
      findAll('organization-status-code', { reload: true }),
    );

    // A new organisation cannot start "In oprichting"
    if (this.args.excludeInFormation) {
      return statuses.filter(
        (status) => status.id !== ORGANIZATION_STATUS.IN_FORMATION,
      );
    }

    return statuses;
  });
}
