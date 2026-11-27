import Component from '@glimmer/component';
import { service } from '@ember/service';
import { restartableTask } from 'ember-concurrency';
import { trackedTask } from 'reactiveweb/ember-concurrency';
import { getLastEdited } from 'frontend-organization-portal/utils/get-last-edited';

const siteChanges = ['site', 'organization-core-data', 'new-organisation'];
const eventChanges = ['change-event', 'change-event-edit', 'new-organisation'];
const pages = {
  'core-data': {
    aggregates: ['organization-core-data', 'new-organisation'],
    detailAggregates: ['site', 'change-event', 'change-event-edit'],
  },
  sites: {
    aggregates: ['site'],
    detailAggregates: ['organization-core-data', 'new-organisation'],
    recordTypes: ['sites', 'addresses', 'contact-points'],
  },
  site: { detailAggregates: siteChanges },
  'change-events': { aggregates: eventChanges },
  'change-event': { detailAggregates: eventChanges },
  'related-organizations': { aggregates: ['related-organizations'] },
};

const historyRole =
  /^(?:ABBOrganisatiePortaal(?:Gebruiker|Erediensten)-)?(?:editeerder|valideerder)$/;

export default class PageLastEditedComponent extends Component {
  @service session;
  @service role;
  @service changeRequests;

  get canSeeHistory() {
    if (!this.session.isAuthenticated) return false;
    const role = this.role.activeRole;
    return (
      historyRole.test(role ?? '') ||
      (this.session.isMockLoginSession && role === 'Gebruiker')
    );
  }

  loadHistory = restartableTask(
    async (allowed, page, organization, recordIds, date) => {
      if (!allowed || !organization) return null;
      if (date) return { date };

      try {
        return {
          date: await getLastEdited(this.changeRequests, {
            ...pages[page],
            organization,
            recordIds,
          }),
        };
      } catch {
        return { date: null };
      }
    },
  );

  history = trackedTask(this, this.loadHistory, () => [
    this.canSeeHistory,
    this.args.page,
    this.args.organization,
    this.args.recordIds,
    this.args.date,
  ]);

  get result() {
    return this.canSeeHistory && this.history.isFinished
      ? this.history.value
      : null;
  }
}
