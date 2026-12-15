import { module, test } from 'qunit';
import { setupRenderingTest } from 'frontend-organization-portal/tests/helpers';
import { render, click } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

module(
  'Integration | Component | related-organizations-filters',
  function (hooks) {
    setupRenderingTest(hooks);

    function setup(context) {
      context.model = { selectableRoleLabels: [] };
      context.noop = () => {};
      context.activeRelationsOnly = true;
      context.activeOrganizationsOnly = true;
      context.onSelectedRoleChange = () => {};
      context.onActiveRelationsOnlyChange = (value) => {
        context.set('activeRelationsOnly', value);
      };
      context.onActiveOrganizationsOnlyChange = (value) => {
        context.set('activeOrganizationsOnly', value);
      };
      context.resetCalls = 0;
      context.onReset = () => {
        context.resetCalls++;
        context.set('activeRelationsOnly', true);
        context.set('activeOrganizationsOnly', true);
      };
    }

    function renderFilters() {
      return render(hbs`
      <RelatedOrganizationsFilters
        @model={{this.model}}
        @isOpenInitially={{true}}
        @selectedRole={{this.selectedRole}}
        @onSelectedRoleChange={{this.onSelectedRoleChange}}
        @startDate={{this.startDate}}
        @onStartDateChange={{this.noop}}
        @endDate={{this.endDate}}
        @onEndDateChange={{this.noop}}
        @activeRelationsOnly={{this.activeRelationsOnly}}
        @onActiveRelationsOnlyChange={{this.onActiveRelationsOnlyChange}}
        @activeOrganizationsOnly={{this.activeOrganizationsOnly}}
        @onActiveOrganizationsOnlyChange={{this.onActiveOrganizationsOnlyChange}}
        @onReset={{this.onReset}}
      />
    `);
    }

    function checkboxStates(element) {
      return [...element.querySelectorAll('input[type="checkbox"]')].map(
        (box) => box.checked,
      );
    }

    test('it lays the filters out in four equal grid columns', async function (assert) {
      setup(this);
      await renderFilters();

      const items = this.element.querySelectorAll(
        'form.au-o-grid > .au-o-grid__item',
      );
      assert.strictEqual(items.length, 5, 'four filters and the reset row');
      const widths = [...items]
        .slice(0, 4)
        .map((item) => item.getBoundingClientRect().width);
      assert.true(widths[0] > 0, 'blocks have a width');
      assert.strictEqual(new Set(widths).size, 1, 'all four blocks are equal');
    });

    test('it resets the filters and keeps the checkboxes in sync', async function (assert) {
      setup(this);
      this.set('activeRelationsOnly', false);
      this.set('activeOrganizationsOnly', false);
      await renderFilters();
      assert.deepEqual(checkboxStates(this.element), [false, false]);

      await click('button[type="reset"]');

      assert.strictEqual(this.resetCalls, 1, 'reset action fired once');
      assert.deepEqual(
        checkboxStates(this.element),
        [true, true],
        'checkboxes show the reset values',
      );
    });

    test('it shows the reset control like the main organizations page', async function (assert) {
      setup(this);
      await renderFilters();

      const button = this.element.querySelector('button[type="reset"]');
      assert.true(button.classList.contains('au-c-button--link'), 'link skin');
      assert.true(/Herstel alle filters/.test(button.textContent), 'label');
      assert.true(!!button.querySelector('svg'), 'cross icon');
    });
  },
);
