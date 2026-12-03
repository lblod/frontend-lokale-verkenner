import Component from '@glimmer/component';
import { service } from '@ember/service';

export default class NavigationBarComponent extends Component {
  @service router;

  get isOrganizationDetailRoute() {
    return this.router.currentRouteName?.startsWith('organizations.organization');
  }
}
