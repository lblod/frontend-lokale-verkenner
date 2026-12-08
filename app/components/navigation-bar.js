import Component from '@glimmer/component';
import { service } from '@ember/service';

export default class NavigationBarComponent extends Component {
  @service router;
}
