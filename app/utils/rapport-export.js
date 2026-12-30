import { findRecord, query } from '@warp-drive/legacy/compat/builders';
import telFormat from 'frontend-lokale-verkenner/helpers/tel-format';
import { CHANGE_EVENT_TYPE } from 'frontend-lokale-verkenner/models/change-event-type';
import {
  findPrimaryContact,
  findSecondaryContact,
} from 'frontend-lokale-verkenner/models/contact-point';
import { ID_NAME } from 'frontend-lokale-verkenner/models/identifier';
import { getRelationStatus } from 'frontend-lokale-verkenner/utils/relation-status';

// Records per request when a page needs all of them.
const PAGE_SIZE = 100;

// Per page: the title of the sheet, its columns after those of the
// organisation, what to load with the organisation, and a loader that
// returns one object per row, keyed by column label.
const PAGES = {
  'core-data': {
    name: 'Kerngegevens',
    columns: [
      'Juridische naam',
      'Alternatieve naam',
      'Type bestuur',
      'Juridische vorm',
      'Inhoudelijk thema',
      'Bijkomende kwalificatie(s)',
      'Rechtsgrond',
      'Stadstitel',
      'Soort eredienst',
      'Strekking',
      'Grensoverschrijdend',
      'Regio',
      'Werkingsgebied',
      'Geplande einddatum',
      'Doel',
      'Status',
      'NIS',
      'Adres',
      'Provincie',
      'Primair telefoonnummer',
      'Secundair telefoonnummer',
      'E-mail',
      'Website',
    ],
    include: [
      'primary-site.address',
      'primary-site.contacts',
      'changed-by.type',
      'content-themes',
      'additional-qualifications',
    ],
    load: coreData,
  },
  sites: {
    name: 'Vestigingen',
    columns: [
      'Type vestiging',
      'Primair correspondentieadres',
      'Adres',
      'Provincie',
      'Primair telefoonnummer',
      'Secundair telefoonnummer',
      'E-mail',
      'Website',
    ],
    include: [
      'primary-site.address',
      'primary-site.contacts',
      'primary-site.site-type',
      'sites.address',
      'sites.contacts',
      'sites.site-type',
    ],
    load: sites,
  },
  'change-events': {
    name: 'Veranderingsgebeurtenissen',
    columns: [
      'Type veranderingsgebeurtenis',
      'Datum veranderingsgebeurtenis',
      'Beschrijving',
      'Links naar besluiten',
      'Resulterende status',
    ],
    include: [],
    load: changeEvents,
  },
  'related-organizations': {
    name: 'Gerelateerde organisaties',
    columns: [
      'Type relatie',
      'Type organisatie',
      'Naam gerelateerde organisatie',
      'Status organisatie',
      'Startdatum relatie',
      'Einddatum relatie',
      'Status relatie',
    ],
    include: [],
    load: relatedOrganizations,
  },
};

/**
 * The export of an organisation page: everything the page can show about the
 * organisation, whatever its filters and pagination show now.
 *
 * @param {string} page - "core-data", "sites", "change-events" or
 *     "related-organizations".
 * @param {string} organizationId - The uuid of the organisation.
 * @param {{ store: Store, scopeOfOperation: ScopeOfOperationService }} services
 * @returns {Promise<{ name: string, organizationName: string, columns: string[], rows: string[][] }>}
 *     Every value is a string.
 */
export async function loadExport(
  page,
  organizationId,
  { store, scopeOfOperation },
) {
  const { name, columns, include, load } = PAGES[page];

  // One request for the organisation: a second one with other includes
  // could answer while the rows are being read from the first.
  const { content: organization } = await store.request(
    findRecord('organization', organizationId, {
      reload: true,
      include: [
        // As the organisation pages load it, so they keep what they show.
        'classification',
        'organization-status',
        'identifiers.structured-identifier',
        ...include,
      ].join(),
    }),
  );
  const organizationColumns = await identity(organization);
  const rows = await load(organization, { store, scopeOfOperation });

  // Every row starts with the organisation it is about.
  const allColumns = [...Object.keys(organizationColumns), ...columns];
  return {
    name,
    organizationName: organizationColumns['Naam organisatie'],
    columns: allColumns,
    rows: rows.map((row) =>
      allColumns.map((column) =>
        text({ ...organizationColumns, ...row }[column]),
      ),
    ),
  };
}

/** All records of a query, however many pages that takes. */
async function all(store, type, params) {
  const records = [];
  for (let number = 0; ; number++) {
    const { content } = await store.request(
      query(type, { ...params, page: { size: PAGE_SIZE, number } }),
    );
    records.push(...content);
    if (content.length < PAGE_SIZE) return records;
  }
}

async function identity(organization) {
  const identifiers = (await organization.identifiers).slice();
  const number = async (idName) =>
    (
      await identifiers.find((identifier) => identifier.idName === idName)
        ?.structuredIdentifier
    )?.localId;

  return {
    'URI organisatie': organization.uri,
    'KBO-nummer': await number(ID_NAME.KBO),
    'OVO-nummer': await number(ID_NAME.OVO),
    'Naam organisatie': organization.abbName,
  };
}

/** One row, with the fields of the core data page. A field the page does not show for the organisation type stays empty. */
async function coreData(organization, { scopeOfOperation }) {
  const qualifications = (await organization.additionalQualifications) ?? [];
  const changeEvents = (await organization.changedBy).slice();
  const isCity = changeEvents.some(
    (event) => event.type.id === CHANGE_EVENT_TYPE.CITY,
  );
  const scope = await organization.scope;
  const regions =
    await scopeOfOperation.getReferentieregiosInScope(organization);
  const showsNis = organization.isMunicipality || organization.isProvince;

  return [
    {
      'Juridische naam': organization.legalName,
      'Alternatieve naam': list(organization.alternativeName ?? []),
      'Type bestuur': (await organization.classification)?.label,
      'Juridische vorm': (await organization.legalForm)?.label,
      'Inhoudelijk thema': labels((await organization.contentThemes).slice()),
      'Bijkomende kwalificatie(s)': labels(qualifications.slice()),
      Rechtsgrond: list(qualifications.map((item) => item.legalBasis)),
      Stadstitel: organization.isMunicipality ? (isCity ? 'Ja' : 'Nee') : '',
      'Soort eredienst': (await organization.recognizedWorshipType)?.label,
      Strekking: organization.denomination,
      Grensoverschrijdend: organization.crossBorderNominal,
      Regio: organization.displayRegion ? labels(regions) : '',
      Werkingsgebied: await scopeOfOperation.getScopeLabel(organization),
      'Geplande einddatum': date(organization.expectedEndDate),
      Doel: htmlText(organization.purpose),
      Status: (await organization.organizationStatus)?.label,
      NIS: showsNis ? (await scope?.exactMatch)?.notation : '',
      ...(await contactData(await organization.primarySite)),
    },
  ];
}

async function sites(organization) {
  const primarySite = await organization.primarySite;
  const sites = (await organization.sites).slice();
  // The primary site is not always among the sites.
  if (primarySite && !sites.includes(primarySite)) sites.unshift(primarySite);

  return Promise.all(
    sites.map(async (site) => {
      const type = (await site.siteType)?.label;
      const named = site.isOtherSite && site.siteTypeName;
      return {
        'Type vestiging': named ? `${type} (${site.siteTypeName})` : type,
        'Primair correspondentieadres': site === primarySite ? 'Ja' : 'Neen',
        ...(await contactData(site)),
      };
    }),
  );
}

async function changeEvents(organization, { store }) {
  const results = await all(store, 'change-event-result', {
    'filter[resulting-organization][:id:]': organization.id,
    include: 'result-from.type,result-from.decision,status',
    sort: '-result-from.date',
  });

  return Promise.all(
    results.map(async (result) => {
      const event = await result.resultFrom;
      return {
        'Type veranderingsgebeurtenis': (await event.type)?.label,
        'Datum veranderingsgebeurtenis': date(event.date),
        Beschrijving: event.description,
        'Links naar besluiten': list(
          (await event.decision)?.documentLinks ?? [],
        ),
        'Resulterende status': (await result.status)?.label,
      };
    }),
  );
}

/** The relations in which the organisation is the member, then those in which others are its members. */
async function relatedOrganizations(organization, { store }) {
  const status = await organization.organizationStatus;

  const relations = async (thisSide, otherSide, roleLabel) => {
    const memberships = await all(store, 'membership', {
      [`filter[${thisSide}][:id:]`]: organization.id,
      include: `role,during,${otherSide}.classification,${otherSide}.organization-status`,
    });
    return Promise.all(
      memberships.map(async (membership) => {
        const related = await membership[otherSide];
        const relatedStatus = await related.organizationStatus;
        const during = await membership.during;
        return {
          'Type relatie': (await membership.role)?.[roleLabel],
          'Type organisatie': (await related.classification)?.label,
          'Naam gerelateerde organisatie': related.abbName,
          'Status organisatie': relatedStatus?.label,
          'Startdatum relatie': date(during?.startDate),
          'Einddatum relatie': date(during?.endDate),
          'Status relatie': getRelationStatus({
            endDate: during?.endDate,
            memberStatusId: status?.id,
            organizationStatusId: relatedStatus?.id,
          }).label,
        };
      }),
    );
  };

  return [
    ...(await relations('member', 'organization', 'opLabel')),
    ...(await relations('organization', 'member', 'inverseOpLabel')),
  ];
}

// ---------------------------------------------------------------------------
// Values, as the pages show them
// ---------------------------------------------------------------------------

const text = (value) =>
  value === null || value === undefined ? '' : `${value}`;
const list = (values) => values.filter(Boolean).join('; ');
const labels = (records) => list(records.map((record) => record.label));

/** A date as the pages show it: 29-12-2026. */
function date(value) {
  if (!value) return '';
  const [day, month, year] = new Date(value)
    .toLocaleDateString('nl-BE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
    .split('/');
  return `${day}-${month}-${year}`;
}

/** A telephone number as the pages show it, or as stored when it has no known format. */
function telephone(value) {
  try {
    return telFormat(value);
  } catch {
    return text(value);
  }
}

/** The columns of the address and contact card of a site. */
async function contactData(site) {
  const address = await site?.address;
  const contacts = (await site?.contacts) ?? [];
  const primary = findPrimaryContact(contacts);
  return {
    Adres: address?.fullAddress,
    Provincie: address?.province,
    'Primair telefoonnummer': telephone(primary?.telephone),
    'Secundair telefoonnummer': telephone(
      findSecondaryContact(contacts)?.telephone,
    ),
    'E-mail': primary?.email,
    Website: primary?.website,
  };
}

/** The text of a rich-text field, without its markup. */
function htmlText(html) {
  if (!html) return '';
  return new DOMParser().parseFromString(html, 'text/html').body.textContent;
}

// ---------------------------------------------------------------------------
// Files. They are written from what `loadExport` returns.
// ---------------------------------------------------------------------------

const TELEPHONE = /^\+[\d ]+$/;

/**
 * CSV has no cell types, so a spreadsheet program would evaluate a value that
 * starts with a formula character, also after a line break. An apostrophe
 * makes it plain text. A telephone number like "+32 9 210 10 10" is harmless
 * and stays as it is.
 */
const neutralized = (value) =>
  TELEPHONE.test(value)
    ? value
    : value.replace(/(^|[\r\n])([=+\-@\t\r])/g, "$1'$2");

const csvField = (value) =>
  /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

/** UTF-8 CSV with a BOM, so Excel reads the accents. */
export function toCsv({ columns, rows }) {
  const lines = [columns, ...rows.map((row) => row.map(neutralized))].map(
    (row) => row.map(csvField).join(','),
  );
  return new Blob([`\uFEFF${lines.join('\r\n')}\r\n`], {
    type: 'text/csv;charset=utf-8',
  });
}

/** One sheet with a bold header. Text cells are never evaluated by Excel. */
export async function toXlsx({ name, columns, rows }) {
  // Only loaded when a user asks for an Excel file.
  const { default: writeExcelFile } =
    await import('write-excel-file/universal-single-thread');

  const header = columns.map((value) => ({ value, fontWeight: 'bold' }));
  return writeExcelFile([
    { sheet: name, data: [header, ...rows], stickyRowsCount: 1 },
  ]).toBlob();
}

/** "Kerngegevens" of "Stad Gent" -> kerngegevens-stad-gent-2026-12-29.xlsx */
export function exportFileName(name, organizationName, format) {
  const slug = (value) =>
    value
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '') // accents
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  const day = new Date().toISOString().slice(0, 10);
  const parts = [slug(name), slug(organizationName).slice(0, 60), day];
  return `${parts.filter(Boolean).join('-')}.${format}`;
}

export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // The browser has started the download by now; free the blob's memory.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
