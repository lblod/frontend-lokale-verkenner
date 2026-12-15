import Component from '@glimmer/component';
import { action } from '@ember/object';

export default class RelatedOrganizationsFiltersComponent extends Component {
  // Stop the native reset: it would reset the checkboxes' DOM state without
  // telling the controller, which owns the filter values.
  @action reset(event) {
    event.preventDefault();
    this.args.onReset?.();
  }

  @action preventSubmit(event) {
    event.preventDefault();
  }
}
