import { module, test } from 'qunit';
import { setupRenderingTest } from 'frontend-organization-portal/tests/helpers';
import { click, fillIn, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { DECISION_LINK_REASON } from 'frontend-organization-portal/constants/decision-link-reasons';

module('Integration | Component | decision-document-links', function (hooks) {
  setupRenderingTest(hooks);

  function setup(context, { changeEventAttributes = {} } = {}) {
    const store = context.owner.lookup('service:store');
    const [unknownReason, noLinkReason] = store.push({
      data: [
        {
          type: 'concept',
          id: DECISION_LINK_REASON.UNKNOWN,
          attributes: { label: 'Link niet gekend' },
        },
        {
          type: 'concept',
          id: DECISION_LINK_REASON.NONE,
          attributes: { label: 'Geen link beschikbaar' },
        },
      ],
    });
    context.decision = store.createRecord('decision', {
      documentLinks: ['https://aalst.be/besluiten/2026/123'],
    });
    context.changeEvent = store.createRecord('change-event', {
      missingDecisionLinkReason: unknownReason,
      ...changeEventAttributes,
    });
    context.reasons = [unknownReason, noLinkReason];
    return { unknownReason, noLinkReason };
  }

  test('a stored reason opens on its option with its explanation', async function (assert) {
    setup(this, {
      changeEventAttributes: {
        note: 'Besluit van de gemeenteraad van 1 oktober 2026',
      },
    });
    this.decision.documentLinks = [];

    await render(
      hbs`<ChangeEvents::DecisionDocumentLinks
        @decision={{this.decision}}
        @changeEvent={{this.changeEvent}}
        @reasons={{this.reasons}}
      />`,
    );

    assert.dom('#decision-links-yes-text').isChecked('the text option');
    assert
      .dom('#decision-links-text-input')
      .hasValue('Besluit van de gemeenteraad van 1 oktober 2026');
  });

  test('a stored "no link available" reason opens on its option', async function (assert) {
    const { noLinkReason } = setup(this);
    this.decision.documentLinks = [];
    this.changeEvent.missingDecisionLinkReason = noLinkReason;

    await render(
      hbs`<ChangeEvents::DecisionDocumentLinks
        @decision={{this.decision}}
        @changeEvent={{this.changeEvent}}
        @reasons={{this.reasons}}
      />`,
    );

    assert.dom('#decision-links-no').isChecked('the no-link option');
  });

  test('picking another option drops the values of the others', async function (assert) {
    const { noLinkReason } = setup(this, {
      changeEventAttributes: { missingDecisionLinkReason: null },
    });
    this.decision.addError('documentLinks', 'Geef een geldig internetadres in');

    await render(
      hbs`<ChangeEvents::DecisionDocumentLinks
        @decision={{this.decision}}
        @changeEvent={{this.changeEvent}}
        @reasons={{this.reasons}}
      />`,
    );
    assert.dom('#decision-links-yes-links').isChecked('the links open');

    await click('#decision-links-yes-text');
    assert.deepEqual(this.decision.documentLinks, [], 'the links are dropped');
    assert.strictEqual(this.decision.error?.documentLinks, undefined);
    assert.strictEqual(
      this.changeEvent.missingDecisionLinkReason?.id,
      DECISION_LINK_REASON.UNKNOWN,
      'the reason says the link is not known',
    );

    await fillIn(
      '#decision-links-text-input',
      'Besluit van de gemeenteraad van 1 oktober 2026',
    );
    assert.strictEqual(
      this.changeEvent.note,
      'Besluit van de gemeenteraad van 1 oktober 2026',
    );

    await click('#decision-links-no');
    assert.strictEqual(
      this.changeEvent.missingDecisionLinkReason,
      noLinkReason,
      'the reason says no link is available',
    );
    assert.strictEqual(
      this.changeEvent.note,
      'Besluit van de gemeenteraad van 1 oktober 2026',
      'the explanation stays between the two text options',
    );

    await click('#decision-links-yes-links');
    assert.strictEqual(
      this.changeEvent.missingDecisionLinkReason,
      null,
      'the reason is dropped',
    );
    assert.strictEqual(
      this.changeEvent.note,
      null,
      'the explanation is dropped',
    );
  });
});
