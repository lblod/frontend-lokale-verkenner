import { click, render, waitFor } from '@ember/test-helpers';
import Service from '@ember/service';
import { hbs } from 'ember-cli-htmlbars';
import { module, test } from 'qunit';
import { setupRenderingTest } from 'frontend-lokale-verkenner/tests/helpers';

module('Integration | Component | page-last-edited', function (hooks) {
  setupRenderingTest(hooks);

  hooks.beforeEach(function () {
    this.owner.register(
      'service:session',
      class extends Service {
        isAuthenticated = true;
      },
    );
    this.owner.register(
      'service:current-session',
      class extends Service {
        roles = ['editeerder'];
      },
    );
  });

  const reader = 'ABBLokaleVerkenner-lezer';
  const editor = 'ABBLokaleVerkenner-editeerder';

  for (const [description, roles] of [
    ['reader first', [reader, editor]],
    ['editor first', [editor, reader]],
  ]) {
    test(`history is visible with a Lokale Verkenner editor role (${description})`, async function (assert) {
      this.owner.lookup('service:current-session').roles = roles;

      await render(hbs`
        <PageLastEdited
          @page="core-data"
          @organization="organization-1"
          @date="2026-12-09T12:00:00Z"
        />
      `);

      assert.dom('[data-test-page-last-edited]').includesText('09-12-2026');
      assert.dom('[data-test-view-last-change]').exists();
    });
  }

  test('history is hidden for a reader-only Lokale Verkenner session', async function (assert) {
    this.owner.lookup('service:current-session').roles = [reader];

    await render(hbs`
      <PageLastEdited
        @page="core-data"
        @organization="organization-1"
        @date="2026-12-09T12:00:00Z"
      />
    `);

    assert.dom('[data-test-page-last-edited]').doesNotExist();
    assert.dom('[data-test-view-last-change]').doesNotExist();
  });

  test('with a menu, the history opens from the "Acties" menu next to the page\'s own items', async function (assert) {
    await render(hbs`
      <PageLastEdited
        @page="core-data"
        @organization="organization-1"
        @date="2026-12-09T12:00:00Z"
        @hasMenu={{true}}
      >
        <:default><AuButton data-test-edit>Bewerk</AuButton></:default>
        <:menu><AuButton data-test-own-item>Download</AuButton></:menu>
      </PageLastEdited>
    `);

    assert.dom('[data-test-edit]').exists('the main action stays a button');
    assert.dom('[data-test-page-actions]').hasText('Acties');
    assert.dom('[data-test-view-last-change]').doesNotExist();
    assert.dom('[data-test-page-last-edited]').includesText('09-12-2026');

    await click('[data-test-page-actions] button');
    assert.dom('[data-test-page-actions] [data-test-own-item]').exists();
    assert
      .dom('[data-test-page-actions] [data-test-view-last-change]')
      .hasText('Bekijk wijzigingen');
  });

  test('with a menu, a reader gets the menu without the history', async function (assert) {
    this.owner.lookup('service:current-session').roles = [reader];

    await render(hbs`
      <PageLastEdited
        @page="core-data"
        @organization="organization-1"
        @hasMenu={{true}}
      >
        <:menu><AuButton data-test-own-item>Download</AuButton></:menu>
      </PageLastEdited>
    `);

    await click('[data-test-page-actions] button');
    assert.dom('[data-test-own-item]').exists();
    assert.dom('[data-test-view-last-change]').doesNotExist();
    assert.dom('[data-test-page-last-edited]').doesNotExist();
  });

  test('the history controls keep their space while requests load', async function (assert) {
    const { promise, resolve } = Promise.withResolvers();
    this.owner.register(
      'service:change-requests',
      class extends Service {
        list() {
          return promise;
        }
      },
    );

    const rendered = render(hbs`
      <PageLastEdited @page="core-data" @organization="organization-1">
        <AuButton>Bewerk</AuButton>
      </PageLastEdited>
    `);
    const button = await waitFor('[data-test-view-last-change]');
    const badge = document.querySelector(
      '[data-test-page-last-edited] .au-c-pill',
    );
    assert.dom(button).isDisabled();
    assert.dom(badge).hasText('Laatst bewerkt: Laden…');

    resolve({
      requests: [
        {
          id: 'request-1',
          attributes: {
            aggregate: 'organization-core-data',
            'applied-at': '2026-12-09T12:00:00Z',
          },
        },
      ],
      links: {},
    });
    await rendered;
    await waitFor('[data-test-view-last-change]:enabled');

    assert.strictEqual(
      document.querySelector('[data-test-view-last-change]'),
      button,
    );
    assert.strictEqual(
      document.querySelector('[data-test-page-last-edited] .au-c-pill'),
      badge,
    );
    assert.dom(badge).includesText('09-12-2026');
  });

  test('the modal shows the five most recently applied changes to this page', async function (assert) {
    const requests = [2, 8, 4, 7, 6, 9, 5, 3].map((day) => ({
      id: `request-${day}`,
      attributes: {
        aggregate: 'site',
        'applied-at': `2026-12-0${day}T12:00:00Z`,
      },
    }));
    this.owner.register(
      'service:change-requests',
      class extends Service {
        list() {
          return { requests, links: {} };
        }

        find(id) {
          const request = requests.find((entry) => entry.id === id);
          const operations = [
            {
              op: 'update',
              data: {
                type: 'addresses',
                id: 'other-address',
                attributes: { street: 'Andere vestiging' },
              },
            },
          ];
          if (id !== 'request-9') {
            operations.push({
              op: 'update',
              data: {
                type: 'addresses',
                id: 'this-address',
                attributes: { street: `Kerkstraat ${id.at(-1)}` },
              },
            });
          }
          return {
            ...request,
            attributes: { ...request.attributes, operations },
          };
        }
      },
    );

    await render(hbs`
      <AuModalContainer />
      <PageLastEdited
        @page="site"
        @organization="organization-1"
        @recordIds={{array "this-address"}}
      />
    `);
    await click('[data-test-view-last-change]');
    await waitFor('[data-test-page-history-entry]');

    assert.dom('[data-test-modal-title]').hasText('Laatste 5 wijzigingen');
    const entries = Array.from(
      document.querySelectorAll('[data-test-page-history-entry]'),
      (entry) => entry.getAttribute('data-test-page-history-entry'),
    );
    assert.deepEqual(entries, [
      'request-8',
      'request-7',
      'request-6',
      'request-5',
      'request-4',
    ]);
    const newest = '[data-test-page-history-entry="request-8"]';
    assert.dom(`${newest} summary strong`).hasText('Straat');
    assert.dom(`${newest} summary time`).includesText('08-12-2026');
    assert.dom(newest).hasNoAttribute('open');
    await click(`${newest} summary`);
    await waitFor(`${newest} [data-test-history-entry-details]`);
    assert.dom(newest).hasAttribute('open');
    assert.dom(newest).includesText('Kerkstraat 8');
    assert.dom(newest).doesNotIncludeText('Andere vestiging');
    const older = '[data-test-page-history-entry="request-7"]';
    await click(`${older} summary`);
    await waitFor(`${older} [data-test-history-entry-details]`);
    assert.dom(older).includesText('Kerkstraat 7');
  });
});
