import Component from '@glimmer/component';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import {
  exportFileName,
  loadExport,
  saveBlob,
  toCsv,
  toXlsx,
} from 'frontend-lokale-verkenner/utils/rapport-export';

const WRITERS = { xlsx: toXlsx, csv: toCsv };

/**
 * A button that downloads everything an organisation page can show about the
 * organisation as an Excel or CSV file. The file is made in the browser, at
 * the moment of the click.
 *
 * @param {string} organizationId - The uuid of the organisation.
 * @param {string} page - The page to export: "core-data", "sites",
 *     "change-events" or "related-organizations".
 */
export default class RapportExportComponent extends Component {
  @service store;
  @service scopeOfOperation;

  @tracked isDownloading = false;
  @tracked hasFailed = false;

  @action
  async download(format) {
    this.hasFailed = false;
    this.isDownloading = true;
    try {
      const dataset = await loadExport(
        this.args.page,
        this.args.organizationId,
        { store: this.store, scopeOfOperation: this.scopeOfOperation },
      );
      const blob = await WRITERS[format](dataset);
      // Nothing to save for a user who has left the page in the meantime.
      if (this.isDestroying) return;
      saveBlob(
        blob,
        exportFileName(dataset.name, dataset.organizationName, format),
      );
    } catch (error) {
      console.error('The export could not be made:', error);
      this.hasFailed = true;
    } finally {
      this.isDownloading = false;
    }
  }
}
