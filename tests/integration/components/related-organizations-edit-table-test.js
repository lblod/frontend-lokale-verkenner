import { module, test } from 'qunit';
import { setupRenderingTest } from 'frontend-lokale-verkenner/tests/helpers';
import { click, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { task } from 'ember-concurrency';

class Page {
  remove = task(async (membership) => {
    this.removedMembership = membership;
  });
}

module(
  'Integration | Component | related-organizations-edit-table',
  function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
      const store = this.owner.lookup('service:store');
      const [organization, member, role] = store.push({
        data: [
          {
            type: 'organization',
            id: 'organization',
            attributes: { name: 'Organisatie' },
          },
          { type: 'organization', id: 'member', attributes: { name: 'Lid' } },
          {
            type: 'membership-role',
            id: 'role',
            attributes: { label: 'Heeft een relatie met' },
          },
        ],
      });
      this.stored = store.push({
        data: {
          type: 'membership',
          id: 'membership',
          relationships: {
            organization: {
              data: { type: 'organization', id: organization.id },
            },
            member: { data: { type: 'organization', id: member.id } },
            role: { data: { type: 'membership-role', id: role.id } },
          },
        },
      });
      this.added = store.createRecord('membership', {
        member: organization,
        role,
      });
      this.memberships = [this.stored, this.added];
      this.model = {
        organization,
        allowedRoleLabels: [],
        selectableRoleLabels: [],
      };
      this.page = new Page();
      this.remove = this.page.remove;
      this.noop = () => {};
      this.displayRoleLabel = () => 'Heeft een relatie met';
    });

    async function renderTable(canDeleteRelationships) {
      this.canDeleteRelationships = canDeleteRelationships;
      await render(hbs`
      <RelatedOrganizationsEditTable
        @content={{this.memberships}}
        @model={{this.model}}
        @page={{0}}
        @size={{10}}
        @selectedRole={{this.selectedRole}}
        @canDeleteRelationships={{this.canDeleteRelationships}}
        @removeRelatedOrganization={{this.remove}}
        @addRelatedOrganization={{this.noop}}
        @updateMembershipRole={{this.noop}}
        @displayRoleLabel={{this.displayRoleLabel}}
        @setOtherRelatedOrganization={{this.noop}}
        @setStartDate={{this.noop}}
        @setEndDate={{this.noop}}
      />
    `);
    }

    // The "Verwijder" button of the given table row, if it has one.
    function removeButtonOf(element, row) {
      const buttons = element
        .querySelectorAll('tbody tr')
        [row].querySelectorAll('button');
      return [...buttons].find(
        (button) => button.textContent.trim() === 'Verwijder',
      );
    }

    test('it shows the remove button on every row when the session may delete relationships', async function (assert) {
      await renderTable.call(this, true);

      assert.ok(removeButtonOf(this.element, 0), 'on the stored relationship');
      assert.ok(removeButtonOf(this.element, 1), 'on the added row');
    });

    test('it shows the remove button only on added rows when the session may not delete relationships', async function (assert) {
      await renderTable.call(this, false);

      assert.notOk(
        removeButtonOf(this.element, 0),
        'not on the stored relationship',
      );
      const button = removeButtonOf(this.element, 1);
      assert.ok(button, 'on the added row');
      await click(button);
      assert.strictEqual(this.page.removedMembership, this.added);
    });
  },
);
