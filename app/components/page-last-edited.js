import Component from '@glimmer/component';
import { service } from '@ember/service';
import { restartableTask } from 'ember-concurrency';
import { trackedTask } from 'reactiveweb/ember-concurrency';

export default class PageLastEditedComponent extends Component {
  @service session;

  loadHistory = restartableTask(
    async (authenticated, page, organization, record) => {
      if (!authenticated || !organization) return null;

      const params = new URLSearchParams({ page, organization });
      if (record) params.set('record', record);

      try {
        const response = await fetch(`/page-edit-history?${params}`, {
          headers: { Accept: 'application/json' },
        });
        return response.ok ? await response.json() : null;
      } catch {
        return null;
      }
    },
  );

  history = trackedTask(this, this.loadHistory, () => [
    this.session.isAuthenticated,
    this.args.page,
    this.args.organization,
    this.args.record,
  ]);

  get result() {
    return this.history.isFinished ? this.history.value : null;
  }

  get date() {
    return this.args.date ?? this.result?.date;
  }
}
