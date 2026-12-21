import { module, test } from 'qunit';
import sinon from 'sinon';
import { setupTest } from 'frontend-lokale-verkenner/tests/helpers';
import IndexRoute from 'frontend-lokale-verkenner/routes/organizations/organization/related-organizations/index';

module(
  'Unit | Route | organizations/organization/related-organizations/index',
  function (hooks) {
    setupTest(hooks);

    // The organizations routes are a lazy bundle, so register the route first.
    hooks.beforeEach(function () {
      this.owner.register(
        'route:organizations/organization/related-organizations/index',
        IndexRoute,
      );
    });

    hooks.afterEach(function () {
      sinon.restore();
    });

    this.store = function () {
      return this.owner.lookup('service:store');
    };

    this.route = function () {
      return this.owner.lookup(
        'route:organizations/organization/related-organizations/index',
      );
    };

    /**
     * Push a persisted organization with two persisted memberships into the
     * store: one in which it is the member (of `a`) and one in which the
     * member (`b`) is the related organization's counter side.
     */
    function pushOrganizationWithMemberships(store) {
      const records = store.push({
        data: [
          // organization-classification-code
          {
            type: 'organization-classification-code',
            id: 'classification',
            attributes: { label: 'Gemeente' },
          },
          // membership-role
          {
            type: 'membership-role',
            id: 'role',
            attributes: { label: 'Heeft een relatie met' },
          },
          // organizations
          {
            type: 'organization',
            id: 'organization',
            attributes: { name: 'Organisatie' },
            relationships: {
              classification: {
                data: {
                  type: 'organization-classification-code',
                  id: 'classification',
                },
              },
            },
          },
          {
            type: 'organization',
            id: 'a',
            attributes: { name: 'A' },
            relationships: {
              classification: {
                data: {
                  type: 'organization-classification-code',
                  id: 'classification',
                },
              },
            },
          },
          {
            type: 'organization',
            id: 'b',
            attributes: { name: 'B' },
            relationships: {
              classification: {
                data: {
                  type: 'organization-classification-code',
                  id: 'classification',
                },
              },
            },
          },
          // memberships
          {
            type: 'membership',
            id: 'membership-a',
            relationships: {
              organization: {
                data: { type: 'organization', id: 'organization' },
              },
              member: { data: { type: 'organization', id: 'a' } },
              role: { data: { type: 'membership-role', id: 'role' } },
            },
          },
          {
            type: 'membership',
            id: 'membership-b',
            relationships: {
              organization: { data: { type: 'organization', id: 'b' } },
              member: { data: { type: 'organization', id: 'organization' } },
              role: { data: { type: 'membership-role', id: 'role' } },
            },
          },
        ],
      });

      return {
        organization: records[2],
        potentialRows: [records[5], records[6]],
      };
    }

    async function setupRouteWithResponse() {
      const store = this.store();
      const { organization, potentialRows } =
        pushOrganizationWithMemberships(store);
      const route = this.route();
      route.parentModelCalls = [];
      route.modelFor = (name) => {
        route.parentModelCalls.push(name);
        return { organization, roles: [] };
      };
      // The two membership queries are executed for every model call. The
      // first call returns the memberships in which the organization is the
      // `organization` side and the second the `member` side. After both
      // queries have been answered, the responses repeat for later models.
      let call = 0;
      sinon.stub(store, 'request').callsFake(() => {
        call++;
        return {
          content: call <= 2 ? [potentialRows[call - 1]] : potentialRows,
        };
      });
      return { route };
    }

    test('it starts loading the memberships without suspending the route', async function (assert) {
      await setupRouteWithResponse.call(this);
      const route = this.route();

      const model = await route.model({ size: 500, page: 0 });

      assert.deepEqual(
        route.parentModelCalls,
        [
          'organizations.organization.related-organizations',
          'organizations.organization.related-organizations',
        ],
        'the model and the task both use the parent model',
      );
      assert.true(model.loadMembershipsTaskInstance.isRunning, 'load running');
      assert.false(model.loadMembershipsTaskInstance.isError);
    });

    test('it exposes the loaded memberships once the task finishes', async function (assert) {
      await setupRouteWithResponse.call(this);
      const route = this.route();

      const model = await route.model({ size: 500, page: 0 });
      const rows = await model.loadMembershipsTaskInstance;

      assert.strictEqual(
        rows.length,
        2,
        'both memberships are converted to rows',
      );
      assert.strictEqual(model.loadMembershipsTaskInstance.value, rows);
    });

    test('it gives each load its own instance and rows', async function (assert) {
      await setupRouteWithResponse.call(this);
      const route = this.route();

      const first = await route.model({ size: 500, page: 0 });
      const firstRows = await first.loadMembershipsTaskInstance;

      // Simulate a filter change: the model hook runs again with new params.
      const second = await route.model({ size: 500, page: 0 });

      assert.notStrictEqual(
        second.loadMembershipsTaskInstance,
        first.loadMembershipsTaskInstance,
        'the new model carries the new load, not the previous one',
      );

      const secondRows = await second.loadMembershipsTaskInstance;
      assert.true(secondRows.length > 0, 'the new load delivers its rows');
      assert.notStrictEqual(
        secondRows,
        firstRows,
        'the rows of the previous load are replaced, not reused',
      );
    });
  },
);
