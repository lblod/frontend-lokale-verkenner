import { service } from '@ember/service';
import Component from '@glimmer/component';
import { restartableTask } from 'ember-concurrency';
import { trackedTask } from 'reactiveweb/ember-concurrency';
import { appliedAt } from 'frontend-organization-portal/utils/get-last-edited';
import {
  findPageChanges,
  pageOperations,
} from 'frontend-organization-portal/utils/page-change-requests';

const HISTORY_LIMIT = 5;

export default class PageChangeHistoryComponent extends Component {
  @service changeRequests;

  loadChanges = restartableTask(async ({ candidates, options }) => {
    try {
      const requests = await findPageChanges(
        this.changeRequests,
        candidates,
        options,
        HISTORY_LIMIT,
      );
      return await Promise.all(
        requests.map((request) => this.loadEntry(request, options)),
      );
    } catch {
      return null;
    }
  });

  changes = trackedTask(this, this.loadChanges, () => [this.args.history]);

  get loadFailed() {
    return this.changes.value === null;
  }

  async loadEntry(request, options) {
    const { id } = request;
    const date = appliedAt(request);
    try {
      const detail = request.attributes.operations
        ? request
        : await this.changeRequests.find(id);
      return { id, date, operations: pageOperations(detail, options) };
    } catch {
      return { id, date, operations: null };
    }
  }
}
