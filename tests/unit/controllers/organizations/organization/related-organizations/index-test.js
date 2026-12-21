import { module, test } from 'qunit';
import { setupTest } from 'frontend-lokale-verkenner/tests/helpers';
import IndexController from 'frontend-lokale-verkenner/controllers/organizations/organization/related-organizations/index';
import { RELATION_STATUS } from 'frontend-lokale-verkenner/utils/relation-status';

function row(name, values = {}) {
  return {
    organizationName: name,
    relationStatus: RELATION_STATUS.ACTIVE,
    ...values,
  };
}

module(
  'Unit | Controller | organizations/organization/related-organizations/index',
  function (hooks) {
    setupTest(hooks);

    hooks.beforeEach(function () {
      this.owner.register(
        'controller:organizations/organization/related-organizations/index',
        IndexController,
      );
    });

    function controller(rows) {
      const instance = this.owner.lookup(
        'controller:organizations/organization/related-organizations/index',
      );
      instance.model = {
        loadMembershipsTaskInstance: { isFinished: true, value: rows },
      };
      return instance;
    }

    test('it filters the rows on active relations by default', function (assert) {
      const ctrl = controller.call(this, [
        row('A'),
        row('B', { relationStatus: RELATION_STATUS.INACTIVE }),
      ]);

      assert.strictEqual(
        ctrl.filteredRelatedOrganizations.map((r) => r.organizationName).join(),
        'A',
      );

      ctrl.activeRelationsOnly = false;

      assert.strictEqual(
        ctrl.filteredRelatedOrganizations.map((r) => r.organizationName).join(),
        'A,B',
      );
    });

    test('it filters on a date picked through the string query param', function (assert) {
      const ctrl = controller.call(this, [
        row('A', { startDate: new Date('2024-01-01') }),
        row('B', { startDate: new Date('2024-02-01') }),
      ]);
      ctrl.startDate = '2024-02-01';

      assert.strictEqual(
        ctrl.filteredRelatedOrganizations.map((r) => r.organizationName).join(),
        'B',
      );
    });

    test('it ignores an unreadable date in the URL', function (assert) {
      const ctrl = controller.call(this, [
        row('A', { startDate: new Date('2024-01-01') }),
        row('B'),
      ]);
      ctrl.startDate = 'not-a-date';
      ctrl.endDate = '2024-13-45';

      assert.strictEqual(
        ctrl.filteredRelatedOrganizations.map((r) => r.organizationName).join(),
        'A,B',
        'the rows are kept instead of the table emptying',
      );
    });

    test('it reports whether a filter is set', function (assert) {
      const ctrl = controller.call(this, []);
      assert.false(ctrl.hasActiveFilter);

      ctrl.activeRelationsOnly = false;
      assert.true(ctrl.hasActiveFilter);

      ctrl.activeRelationsOnly = true;
      ctrl.endDate = '2024-02-01';
      assert.true(ctrl.hasActiveFilter);
    });

    test('it clears the filters on reset', function (assert) {
      const ctrl = controller.call(this, []);
      ctrl.selectedRoleLabel = 'Is lid van';
      ctrl.startDate = '2024-01-01';
      ctrl.endDate = '2024-02-01';
      ctrl.activeRelationsOnly = false;

      ctrl.reset();

      assert.false(ctrl.hasActiveFilter);
      assert.true(ctrl.activeRelationsOnly);
    });

    test('it restores the default active-organizations filter on resetFilters', function (assert) {
      const ctrl = controller.call(this, []);
      ctrl.organizationStatus = false;
      ctrl.startDate = '2024-01-01';
      ctrl.page = 3;
      ctrl.sort = '-name';

      ctrl.resetFilters();

      assert.true(ctrl.organizationStatus);
      assert.strictEqual(ctrl.page, 0);
      assert.strictEqual(ctrl.sort, 'name');
      assert.false(ctrl.hasActiveFilter);
    });

    test('it loads every membership at once', function (assert) {
      const ctrl = controller.call(this, []);

      assert.strictEqual(
        ctrl.size,
        500,
        'the table filters and sorts all rows itself, so it needs all of them',
      );
    });

    test('it shows the table loader while the memberships load', function (assert) {
      const ctrl = controller.call(this, []);
      const taskInstance = { isRunning: true };
      ctrl.model = { loadMembershipsTaskInstance: taskInstance };

      assert.true(ctrl.showTableLoader);

      taskInstance.isRunning = false;

      assert.false(ctrl.showTableLoader, 'the loader is hidden once loaded');
    });

    test('it shows the stale rows while a new load is running', function (assert) {
      const ctrl = controller.call(this, []);
      const taskInstance = { isRunning: true, value: ['new'] };
      ctrl.model = {
        loadMembershipsTaskInstance: taskInstance,
        loadedRelatedOrganizations: ['previous'],
      };

      assert.deepEqual(
        ctrl.relatedOrganizations,
        ['previous'],
        'the previous rows are used while the task runs',
      );

      // A new tracked model object invalidates the getters, like Ember
      // provides when the route's model hook runs again.
      ctrl.model = {
        ...ctrl.model,
        loadMembershipsTaskInstance: { isFinished: true, value: ['new'] },
      };

      assert.deepEqual(
        ctrl.relatedOrganizations,
        ['new'],
        'the finished result is used',
      );
    });

    test('it reports a failed load', function (assert) {
      const ctrl = controller.call(this, []);
      ctrl.model = {
        loadMembershipsTaskInstance: {
          isFinished: true,
          isSuccessful: false,
          isError: true,
        },
      };

      assert.true(ctrl.hasErrored);
    });
  },
);
