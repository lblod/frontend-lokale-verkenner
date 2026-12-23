import { module, test } from 'qunit';
import sinon from 'sinon';
import { click, currentURL, visit } from '@ember/test-helpers';
import config from 'frontend-lokale-verkenner/config/environment';
import { authenticateSession } from 'ember-simple-auth/test-support';
import { setupApplicationTest } from 'frontend-lokale-verkenner/tests/helpers';
import { CLASSIFICATION } from 'frontend-lokale-verkenner/models/administrative-unit-classification-code';

/**
 * A gemeente, the kind of organisation whose page shows both links today.
 */
const GEMEENTE = {
  type: 'administrative-units',
  id: 'org-aalst',
  attributes: { name: 'Gemeente Aalst', 'legal-name': 'Gemeente Aalst' },
  relationships: {
    classification: {
      data: {
        type: 'administrative-unit-classification-codes',
        id: CLASSIFICATION.MUNICIPALITY.id,
      },
    },
    'organization-status': {
      data: { type: 'organization-status-codes', id: 'status-1' },
    },
    identifiers: { data: [] },
  },
};

const INCLUDED = [
  {
    type: 'administrative-unit-classification-codes',
    id: CLASSIFICATION.MUNICIPALITY.id,
    attributes: { label: 'Gemeente' },
  },
  {
    type: 'organization-status-codes',
    id: 'status-1',
    attributes: { label: 'Actief' },
  },
];

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/vnd.api+json' },
  });
}

module('Acceptance | module menu', function (hooks) {
  setupApplicationTest(hooks);

  hooks.beforeEach(async function () {
    const adapter = this.owner.lookup('adapter:application');
    sinon.stub(adapter, 'findRecord').callsFake(async (store, schema, id) => {
      if (schema.modelName === 'account') {
        return {
          data: {
            type: 'accounts',
            id,
            relationships: { user: { data: { type: 'users', id: 'user-1' } } },
          },
          included: [
            {
              type: 'users',
              id: 'user-1',
              attributes: { 'first-name': 'Test', 'family-name': 'Gemeente' },
            },
          ],
        };
      }
      // A copy: the serializer normalises a document in place
      return structuredClone({ data: GEMEENTE, included: INCLUDED });
    });
    sinon.stub(adapter, 'findAll').resolves({ data: [] });
    sinon.stub(adapter, 'query').resolves({ data: [] });
    this.fetch = sinon.stub(window, 'fetch').callsFake(async (url) => {
      const { pathname } = new URL(url, window.location.origin);
      if (pathname === '/search/organizations/search') {
        return jsonResponse(200, { count: 0, data: [] });
      }
      if (pathname === '/change-requests/permissions') {
        return jsonResponse(200, {
          'can-edit': false,
          'can-decide': false,
          'can-create': [],
          rules: [],
        });
      }
      return jsonResponse(404, { errors: [{ status: '404' }] });
    });

    await authenticateSession({
      data: {
        attributes: {
          roles: ['ABBOrganisatiePortaalGebruiker-beheerder'],
        },
      },
      relationships: {
        account: { data: { type: 'accounts', id: 'account-1' } },
        group: { data: { type: 'groups', id: 'org-aalst' } },
      },
    });
  });

  hooks.afterEach(function () {
    sinon.restore();
  });

  test('the index redirects to the organisations list with a link back to Loket when configured', async function (assert) {
    const loketUrl = 'https://loket.lokaalbestuur.vlaanderen.be';
    sinon.stub(config, 'loketUrl').value(loketUrl);

    await visit('/');

    assert.strictEqual(currentURL(), '/organisaties');
    assert.dom('[data-test-loket-link]').hasAttribute('href', loketUrl);
  });

  test('the switch-login route sends an authenticated visitor to the index', async function (assert) {
    await visit('/switch-login');

    assert.strictEqual(currentURL(), '/organisaties');
  });

  test('the account menu offers switching organisations next to logging out', async function (assert) {
    await visit('/organisaties');

    await click('[data-test-dropdown-button]');

    assert
      .dom('[role="menu"] a[href="/authorization/switch"]')
      .hasText('Wissel van organisatie');
    assert
      .dom('[role="menu"] a[href="/authorization/logout"]')
      .hasText('Afmelden');
  });

  test("a gemeente's organization page offers no Bestuursorganen or Leidinggevenden link", async function (assert) {
    await visit('/organisaties/org-aalst');

    assert
      .dom('a[href="/organisaties/org-aalst/bestuursorganen"]')
      .doesNotExist();
    assert
      .dom('a[href="/organisaties/org-aalst/leidinggevenden"]')
      .doesNotExist();
    assert.dom('a[href="/organisaties/org-aalst/kerngegevens"]').exists();
    assert.dom('a[href="/organisaties/org-aalst/vestigingen"]').exists();
  });
});

module('Acceptance | module menu | login page', function (hooks) {
  setupApplicationTest(hooks);

  test('the login page announces no Personen module and no Bestuursorganen', async function (assert) {
    await visit('/login');

    assert.dom('.au-c-card').includesText('Gerelateerde organisaties');
    assert.dom().doesNotIncludeText('Personen');
    assert.dom().doesNotIncludeText('Bestuursorganen');
  });
});
