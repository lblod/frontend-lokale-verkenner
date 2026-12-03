import { module, test } from 'qunit';
import { RELATION_STATUS } from 'frontend-organization-portal/utils/relation-status';
import { filterRelatedOrganizations } from 'frontend-organization-portal/utils/filter-related-organizations';

function row(organizationName, values = {}) {
  return {
    organizationName,
    relationStatus: RELATION_STATUS.ACTIVE,
    ...values,
  };
}

function names(rows) {
  return rows.map((row) => row.organizationName).join(',');
}

module('Unit | Utility | filter-related-organizations', function () {
  test('it filters on active relations', function (assert) {
    const rows = [
      row('A'),
      row('B', { relationStatus: RELATION_STATUS.INACTIVE }),
      row('C'),
    ];

    assert.strictEqual(
      names(filterRelatedOrganizations(rows, { activeRelationsOnly: true })),
      'A,C',
    );
  });

  test('it compares the relation status by id, not by object identity', function (assert) {
    // Robustness only: the route always assigns the frozen status objects.
    const rows = [
      row('A', {
        relationStatus: { id: RELATION_STATUS.ACTIVE.id, label: 'Actief' },
      }),
      row('B', { relationStatus: RELATION_STATUS.INACTIVE }),
    ];

    assert.strictEqual(
      names(filterRelatedOrganizations(rows, { activeRelationsOnly: true })),
      'A',
    );
  });

  test('it filters on the exact start date', function (assert) {
    const rows = [
      row('A', { startDate: new Date('2024-01-01') }),
      row('B', { startDate: new Date('2024-01-02') }),
      row('C'),
    ];

    assert.strictEqual(
      names(
        filterRelatedOrganizations(rows, {
          startDate: new Date('2024-01-01'),
        }),
      ),
      'A',
    );
  });

  test('it filters on the exact end date', function (assert) {
    const rows = [
      row('A', { endDate: new Date('2025-01-01') }),
      row('B', { endDate: new Date('2025-06-01') }),
      row('C'),
    ];

    assert.strictEqual(
      names(
        filterRelatedOrganizations(rows, { endDate: new Date('2025-06-01') }),
      ),
      'B',
    );
  });

  test('it matches on the day only, not on the time', function (assert) {
    const rows = [
      row('A', { startDate: new Date('2024-01-01T08:30:00') }),
      row('B', { startDate: new Date('2024-01-01') }),
      row('C', { startDate: new Date('2025-01-01') }),
    ];

    assert.strictEqual(
      names(
        filterRelatedOrganizations(rows, {
          startDate: new Date('2024-01-01T17:45:00'),
        }),
      ),
      'A,B',
    );
  });

  test('it combines the filters', function (assert) {
    const rows = [
      row('A', {
        startDate: new Date('2024-01-01'),
        endDate: new Date('2025-01-01'),
      }),
      row('B', {
        relationStatus: RELATION_STATUS.INACTIVE,
        startDate: new Date('2024-01-01'),
      }),
      row('C', { startDate: new Date('2024-01-01') }),
    ];

    assert.strictEqual(
      names(
        filterRelatedOrganizations(rows, {
          activeRelationsOnly: true,
          startDate: new Date('2024-01-01'),
          endDate: new Date('2025-01-01'),
        }),
      ),
      'A',
    );
  });

  test('it passes every row through when the filters are unset', function (assert) {
    const rows = [
      row('A'),
      row('B', { relationStatus: RELATION_STATUS.INACTIVE }),
      row('C', { startDate: new Date('2024-01-01') }),
    ];

    assert.strictEqual(names(filterRelatedOrganizations(rows, {})), 'A,B,C');
    assert.strictEqual(names(filterRelatedOrganizations(rows)), 'A,B,C');
  });
});
