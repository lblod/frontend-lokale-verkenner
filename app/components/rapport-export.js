import Component from '@glimmer/component';
import { action } from '@ember/object';
import { service } from '@ember/service';
import {
  exportFileName,
  loadExport,
  saveBlob,
  toCsv,
  toXlsx,
} from 'frontend-lokale-verkenner/utils/rapport-export';

const WRITERS = { xlsx: toXlsx, csv: toCsv };

/**
 * The menu items that download everything an organisation page can show about
 * the organisation, as an Excel or CSV file. The file is made in the browser,
 * at the moment of the click. For the "Acties" menu of a page header.
 *
 * @param {string} organizationId - The uuid of the organisation.
 * @param {string} page - The page to export: "core-data", "sites",
 *     "change-events" or "related-organizations".
 */
export default class RapportExportComponent extends Component {
  @service store;
  @service scopeOfOperation;
  @service toaster;

  @action
  async download(format) {
    // The menu closes on the click, which removes this component: everything
    // the download needs is read first, and its progress is shown in a toast.
    const { store, scopeOfOperation, toaster } = this;
    const { page, organizationId } = this.args;

    const progress = toaster.loading('Even geduld.', 'Rapport wordt gemaakt');
    try {
      const dataset = await loadExport(page, organizationId, {
        store,
        scopeOfOperation,
      });
      const blob = await WRITERS[format](dataset);
      saveBlob(
        blob,
        exportFileName(dataset.name, dataset.organizationName, format),
      );
    } catch (error) {
      console.error('The export could not be made:', error);
      toaster.error(
        'Probeer het later opnieuw.',
        'Het rapport kon niet gemaakt worden',
      );
    } finally {
      toaster.close(progress);
    }
  }
}
