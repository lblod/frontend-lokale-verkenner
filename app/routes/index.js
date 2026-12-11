import Route from '@ember/routing/route';
import { service } from '@ember/service';

export default class IndexRoute extends Route {
  @service router;
  @service session;

  beforeModel(transition) {
    if (this.session.requireAuthentication(transition, 'login')) {
      return this.router.replaceWith('organizations');
    }
  }
}
