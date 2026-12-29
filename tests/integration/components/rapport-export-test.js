import { module, test } from 'qunit';
import { click, render, waitFor, waitUntil } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import sinon from 'sinon';
import { setupRenderingTest } from 'frontend-lokale-verkenner/tests/helpers';
import { ID_NAME } from 'frontend-lokale-verkenner/models/identifier';
import { CHANGE_EVENT_TYPE } from 'frontend-lokale-verkenner/models/change-event-type';
import { ORGANIZATION_STATUS } from 'frontend-lokale-verkenner/models/organization-status-code';

const ACTIVE = { id: ORGANIZATION_STATUS.ACTIVE, label: 'Actief' };
const INACTIVE = { id: ORGANIZATION_STATUS.INACTIVE, label: 'Niet actief' };
const IDENTITY = 'http://example.test/gent,0207451227,OVO002067,Stad Gent';

const SEAT = {
  siteType: { label: 'Maatschappelijke zetel' },
  address: {
    fullAddress: 'Botermarkt 1, 9000 Gent',
    province: 'Oost-Vlaanderen',
  },
  contacts: [
    {
      type: 'Primary',
      telephone: '+3292101010',
      email: 'info@gent.test',
      website: 'https://gent.test',
    },
    { type: 'Secondary', telephone: '+3292202020' },
  ],
};
const DEPOT = {
  siteType: { label: 'Andere vestiging' },
  isOtherSite: true,
  siteTypeName: 'Depot',
  address: { fullAddress: 'Wilsonplein 1, 9000 Gent' },
  contacts: [],
};

/** The organisation as the store returns it, as far as the export reads it. */
const GENT = {
  id: 'gent',
  uri: 'http://example.test/gent',
  abbName: 'Stad Gent',
  legalName: 'Stad Gent',
  alternativeName: ['Gand', 'Ghent'],
  identifiers: [
    { idName: ID_NAME.KBO, structuredIdentifier: { localId: '0207451227' } },
    { idName: ID_NAME.OVO, structuredIdentifier: { localId: 'OVO002067' } },
  ],
  classification: { label: 'Gemeente' },
  legalForm: { label: 'Stad / gemeente' },
  organizationStatus: ACTIVE,
  contentThemes: [],
  additionalQualifications: [],
  changedBy: [{ type: { id: CHANGE_EVENT_TYPE.CITY } }],
  isMunicipality: true,
  displayRegion: true,
  scope: { exactMatch: { notation: '44021' } },
  expectedEndDate: new Date(2030, 0, 31),
  purpose: '<p>Besturen &amp; <b>beheren</b></p>',
  primarySite: SEAT,
  sites: [SEAT, DEPOT],
};

const changeEventResult = (description) => ({
  status: ACTIVE,
  resultFrom: {
    type: { label: 'Fusie' },
    date: new Date(1977, 0, 1),
    description,
    decision: {
      documentLinks: ['https://besluit.test/1', 'https://besluit.test/2'],
    },
  },
});

const ROLE = { opLabel: 'Is lid van', inverseOpLabel: 'Heeft als leden' };
const related = (abbName, organizationStatus = ACTIVE) => ({
  abbName,
  organizationStatus,
  classification: { label: 'Vereniging' },
});

module('Integration | Component | rapport-export', function (hooks) {
  setupRenderingTest(hooks);

  hooks.beforeEach(function () {
    // What the backend answers, per kind of request. Each test replaces what it needs.
    this.changeEventResults = [];
    this.memberships = { member: [], organization: [] };
    this.requests = [];

    const store = this.owner.lookup('service:store');
    this.request = sinon
      .stub(store, 'request')
      .callsFake(async ({ op, data }) => {
        this.requests.push(data);
        if (op === 'findRecord') return { content: GENT };

        const all =
          data.type === 'change-event-result'
            ? this.changeEventResults
            : 'filter[member][:id:]' in data.query
              ? this.memberships.member
              : this.memberships.organization;
        const { number, size } = data.query.page;
        return { content: all.slice(number * size, (number + 1) * size) };
      });

    const scopes = this.owner.lookup('service:scope-of-operation');
    sinon.stub(scopes, 'getScopeLabel').resolves('Gent');
    sinon
      .stub(scopes, 'getReferentieregiosInScope')
      .resolves([{ label: 'Gentse regio' }]);

    // A download is a temporary link to a blob that gets clicked.
    const files = (this.files = []);
    let blob;
    sinon.stub(URL, 'createObjectURL').callsFake((created) => {
      blob = created;
      return 'blob:test';
    });
    sinon.stub(HTMLAnchorElement.prototype, 'click').callsFake(function () {
      files.push({ name: this.download, blob });
    });

    this.day = new Date().toISOString().slice(0, 10);
    this.download = async (format) => {
      const count = files.length;
      await click('[data-test-export-menu] button');
      await click(`[data-test-download-${format}]`);
      // The Excel writer is loaded on demand, which the test helpers do not wait for.
      await waitUntil(() => files.length > count);
      return files.at(-1);
    };
    /** The lines of the CSV download of the rendered page. */
    this.csv = async () => {
      const { blob } = await this.download('csv');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const csv = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
      return csv.split('\r\n');
    };
  });

  hooks.afterEach(function () {
    sinon.restore();
  });

  test('it is one button that offers Excel and CSV', async function (assert) {
    await render(hbs`<RapportExport @organizationId="gent" @page="sites" />`);

    assert.dom('[data-test-export-menu]').hasText('Download rapport');
    assert.dom('[data-test-download-xlsx]').doesNotExist();

    await click('[data-test-export-menu] button');
    assert.dom('[data-test-download-xlsx]').hasText('Excel (.xlsx)');
    assert.dom('[data-test-download-csv]').hasText('CSV (.csv)');
  });

  test('sites: one row per site, each starting with the organisation', async function (assert) {
    await render(hbs`<RapportExport @organizationId="gent" @page="sites" />`);

    assert.deepEqual(await this.csv(), [
      '\uFEFFURI organisatie,KBO-nummer,OVO-nummer,Naam organisatie,Type vestiging,Primair correspondentieadres,Adres,Provincie,Primair telefoonnummer,Secundair telefoonnummer,E-mail,Website',
      `${IDENTITY},Maatschappelijke zetel,Ja,"Botermarkt 1, 9000 Gent",Oost-Vlaanderen,+32 9 210 10 10,+32 9 220 20 20,info@gent.test,https://gent.test`,
      `${IDENTITY},Andere vestiging (Depot),Neen,"Wilsonplein 1, 9000 Gent",,,,,`,
      '',
    ]);
    assert.strictEqual(
      this.files[0].name,
      `vestigingen-stad-gent-${this.day}.csv`,
    );
    assert.true(
      this.requests[0].options.include.includes(
        'identifiers.structured-identifier',
      ),
    );
  });

  test('core data: one row with the fields of the page', async function (assert) {
    await render(
      hbs`<RapportExport @organizationId="gent" @page="core-data" />`,
    );

    const [header, row, end] = await this.csv();
    assert.strictEqual(
      header,
      '\uFEFFURI organisatie,KBO-nummer,OVO-nummer,Naam organisatie,Juridische naam,Alternatieve naam,Type bestuur,Juridische vorm,Inhoudelijk thema,Bijkomende kwalificatie(s),Rechtsgrond,Stadstitel,Soort eredienst,Strekking,Grensoverschrijdend,Regio,Werkingsgebied,Geplande einddatum,Doel,Status,NIS,Adres,Provincie,Primair telefoonnummer,Secundair telefoonnummer,E-mail,Website',
    );
    assert.strictEqual(
      row,
      `${IDENTITY},Stad Gent,Gand; Ghent,Gemeente,Stad / gemeente,,,,Ja,,,,Gentse regio,Gent,31-01-2030,Besturen & beheren,Actief,44021,"Botermarkt 1, 9000 Gent",Oost-Vlaanderen,+32 9 210 10 10,+32 9 220 20 20,info@gent.test,https://gent.test`,
    );
    assert.strictEqual(end, '');
  });

  test('change events: all of them, however many pages that takes', async function (assert) {
    this.changeEventResults = Array.from({ length: 101 }, () =>
      changeEventResult('Fusie van gemeenten'),
    );
    await render(
      hbs`<RapportExport @organizationId="gent" @page="change-events" />`,
    );

    const lines = await this.csv();

    assert.strictEqual(
      lines[0],
      '\uFEFFURI organisatie,KBO-nummer,OVO-nummer,Naam organisatie,Type veranderingsgebeurtenis,Datum veranderingsgebeurtenis,Beschrijving,Links naar besluiten,Resulterende status',
    );
    assert.strictEqual(
      lines[1],
      `${IDENTITY},Fusie,01-01-1977,Fusie van gemeenten,https://besluit.test/1; https://besluit.test/2,Actief`,
    );
    assert.strictEqual(lines.length, 1 + 101 + 1);
    assert.strictEqual(this.requests.length, 1 + 2, 'two pages of events');
  });

  test('related organisations: both sides, with the type label of that side and a derived status', async function (assert) {
    const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    this.memberships = {
      member: [
        {
          role: ROLE,
          organization: related('Farys'),
          during: { startDate: new Date(2000, 0, 1) },
        },
        {
          role: ROLE,
          organization: related('Opgeheven', INACTIVE),
          during: null,
        },
      ],
      organization: [
        {
          role: ROLE,
          member: related('Afgelopen'),
          during: { endDate: yesterday },
        },
      ],
    };
    await render(
      hbs`<RapportExport @organizationId="gent" @page="related-organizations" />`,
    );

    const lines = await this.csv();

    assert.strictEqual(
      lines[0],
      '\uFEFFURI organisatie,KBO-nummer,OVO-nummer,Naam organisatie,Type relatie,Type organisatie,Naam gerelateerde organisatie,Status organisatie,Startdatum relatie,Einddatum relatie,Status relatie',
    );
    assert.deepEqual(
      lines.slice(1, 4).map((line) => line.replace(`${IDENTITY},`, '')),
      [
        'Is lid van,Vereniging,Farys,Actief,01-01-2000,,Actief',
        'Is lid van,Vereniging,Opgeheven,Niet actief,,,Niet actief',
        `Heeft als leden,Vereniging,Afgelopen,Actief,,${lines[3].split(',').at(-2)},Niet actief`,
      ],
    );
  });

  test('csv neutralises formulas and quotes line breaks', async function (assert) {
    this.changeEventResults = [
      changeEventResult('=HYPERLINK("http://evil.test")'),
      changeEventResult('Twee\nregels'),
    ];
    await render(
      hbs`<RapportExport @organizationId="gent" @page="change-events" />`,
    );

    const csv = (await this.csv()).join('\r\n');

    assert.true(csv.includes(',"\'=HYPERLINK(""http://evil.test"")",'));
    assert.true(csv.includes(',"Twee\nregels",'));
  });

  test('excel is a zip file named after the page, the organisation and the day', async function (assert) {
    await render(hbs`<RapportExport @organizationId="gent" @page="sites" />`);

    const { name, blob } = await this.download('xlsx');
    const bytes = new Uint8Array(await blob.arrayBuffer());

    assert.strictEqual(name, `vestigingen-stad-gent-${this.day}.xlsx`);
    assert.deepEqual([...bytes.slice(0, 2)], [0x50, 0x4b], 'a zip file');
  });

  test('it shows that the report is being made', async function (assert) {
    let answer;
    this.request.callsFake(() => new Promise((resolve) => (answer = resolve)));
    await render(hbs`<RapportExport @organizationId="gent" @page="sites" />`);

    await click('[data-test-export-menu] button');
    click('[data-test-download-csv]');
    await waitFor('[data-test-export-loading]');
    assert.dom('[data-test-export-menu]').doesNotExist();

    answer({ content: GENT });
    await waitFor('[data-test-export-menu]');
    assert.strictEqual(this.files.length, 1);
  });

  test('a failed download says so and can be tried again', async function (assert) {
    sinon.stub(console, 'error');
    this.request.onFirstCall().rejects(new Error('no connection'));
    await render(hbs`<RapportExport @organizationId="gent" @page="sites" />`);

    await click('[data-test-export-menu] button');
    await click('[data-test-download-csv]');
    assert
      .dom('[data-test-export-error]')
      .hasText(
        'Het rapport kon niet gemaakt worden. Probeer het later opnieuw.',
      );
    assert.strictEqual(this.files.length, 0);

    await this.download('csv');
    assert.dom('[data-test-export-error]').doesNotExist();
    assert.strictEqual(this.files.length, 1);
  });
});
