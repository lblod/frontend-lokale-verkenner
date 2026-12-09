import { action } from '@ember/object';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import {
  fieldLabel,
  resourceLabel,
} from 'frontend-organization-portal/constants/change-requests';

export default class PageChangeHistoryEntryComponent extends Component {
  @tracked isOpen = false;

  get title() {
    const operations = this.args.entry.operations ?? [];
    const labels = [...new Set(operations.flatMap(operationLabels))];
    if (!labels.length) return 'Wijziging';

    const visibleLabels = labels.slice(0, 3).join(', ');
    const remaining = labels.length - 3;
    if (remaining > 0) return `${visibleLabels} + ${remaining} meer`;
    return visibleLabels;
  }

  @action
  updateOpenState(event) {
    this.isOpen = event.currentTarget.open;
  }
}

function operationLabels({ op, data }) {
  const item = resourceLabel(data.type);
  if (op === 'create') return [`${item} toegevoegd`];
  if (op === 'delete') return [`${item} verwijderd`];

  const attributes = Object.keys(data.attributes ?? {});
  const relationships = Object.keys(data.relationships ?? {});
  const fields = [...attributes, ...relationships];
  if (!fields.length) return [item];

  return fields.map((field) => fieldLabel(data.type, field));
}
