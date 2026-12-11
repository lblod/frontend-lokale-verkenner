import { action } from '@ember/object';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import DateFormat from 'frontend-organization-portal/helpers/date-format';
import {
  fieldLabel,
  fieldRank,
  isOrganizationType,
  resourceLabel,
} from 'frontend-organization-portal/constants/change-requests';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(T.*)?$/;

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

  /** One card per changed record, with its fields as `ChangeRequests::FieldValue` shows them. */
  get records() {
    return (this.args.entry.operations ?? []).map(({ data }) => {
      const { type, attributes = {}, relationships = {} } = data;
      const fields = [
        ...Object.entries(attributes).map(([key, value]) => ({
          key,
          ...attributeField(type, key, value),
        })),
        ...Object.entries(relationships).map(([key, value]) => ({
          key,
          ...relationshipField(value?.data),
        })),
      ]
        .map((field) => ({
          ...field,
          label: fieldLabel(type, field.key),
          rank: fieldRank(type, field.key),
        }))
        .sort((a, b) => a.rank - b.rank || a.key.localeCompare(b.key));
      return { type, label: resourceLabel(type), fields };
    });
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

function attributeField(type, key, value) {
  if (value === null || value === undefined || value === '') return empty();
  if (key === 'purpose' && isOrganizationType(type)) {
    return { kind: 'rich-text', value: String(value) };
  }
  if (Array.isArray(value)) {
    return value.length ? text(value.join(', ')) : empty();
  }
  if (typeof value === 'boolean') return text(value ? 'Ja' : 'Nee');
  if (typeof value === 'string' && DATE_PATTERN.test(value)) {
    return text(DateFormat.compute([value]));
  }
  return text(String(value));
}

function relationshipField(data) {
  if (Array.isArray(data)) {
    return data.length ? { kind: 'references', value: data } : empty();
  }
  if (data && typeof data === 'object')
    return { kind: 'reference', value: data };
  return empty();
}

function text(value) {
  return { kind: 'text', value };
}

function empty() {
  return text('Geen');
}
