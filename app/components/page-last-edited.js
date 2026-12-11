import Component from '@glimmer/component';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { restartableTask } from 'ember-concurrency';
import { trackedTask } from 'reactiveweb/ember-concurrency';
import { getLastEdited } from 'frontend-organization-portal/utils/get-last-edited';
import {
  findPageChanges,
  listPageChangeCandidates,
} from 'frontend-organization-portal/utils/page-change-requests';

const siteChanges = ['site', 'organization-core-data', 'new-organisation'];
const eventChanges = ['change-event', 'change-event-edit', 'new-organisation'];
const pages = {
  'core-data': {
    directAggregates: ['organization-core-data', 'new-organisation'],
    recordCheckAggregates: ['site', 'change-event', 'change-event-edit'],
    recordTypes: ['identifiers', 'structured-identifiers'],
    organizationRelationships: ['primary-site'],
  },
  sites: {
    directAggregates: ['site'],
    recordCheckAggregates: ['organization-core-data', 'new-organisation'],
    recordTypes: ['sites', 'addresses', 'contact-points'],
    organizationRelationships: ['sites', 'primary-site'],
  },
  site: { recordCheckAggregates: siteChanges },
  'change-events': {
    directAggregates: eventChanges,
    recordTypes: [
      'change-events',
      'change-event-results',
      'decisions',
      'decision-activities',
    ],
  },
  'change-event': { recordCheckAggregates: eventChanges },
  'related-organizations': {
    directAggregates: ['related-organizations'],
    recordTypes: ['memberships', 'periods-of-time'],
  },
};

const historyRole =
  /^(?:ABBOrganisatiePortaal(?:Gebruiker|Erediensten)-)?(?:editeerder|valideerder)$/;

export default class PageLastEditedComponent extends Component {
  @service session;
  @service currentSession;
  @service changeRequests;

  @tracked openedHistory = null;

  get canSeeHistory() {
    if (!this.session.isAuthenticated || !this.args.organization) return false;
    const roles = this.currentSession.roles ?? [];
    return (
      roles.some(
        (role) =>
          role === 'ABBLokaleVerkenner-editeerder' || historyRole.test(role),
      ) ||
      (this.session.isMockLoginSession && roles.includes('Gebruiker'))
    );
  }

  loadHistory = restartableTask(
    async (allowed, page, organization, recordIds, date) => {
      if (!allowed) return null;
      if (date) return { date };

      try {
        const options = {
          ...pages[page],
          organization,
          recordIds,
        };
        const candidates = await listPageChangeCandidates(
          this.changeRequests,
          options,
        );
        const requests = await findPageChanges(
          this.changeRequests,
          candidates,
          options,
          1,
        );
        const latest = getLastEdited(requests);
        if (!latest) return { date: null };
        return { ...latest, candidates, options };
      } catch {
        return { error: true };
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
    if (!this.canSeeHistory || !this.history.isFinished) return null;
    return this.history.value;
  }

  get showDetails() {
    return this.openedHistory && this.openedHistory === this.result;
  }

  @action
  openDetails() {
    this.openedHistory = this.result;
  }

  @action
  closeDetails() {
    this.openedHistory = null;
  }
}
