import Controller from '@ember/controller';
import { ID_NAME } from 'frontend-organization-portal/models/identifier';

export default class OrganizationsOrganizationCoreDataIndexController extends Controller {
  isKboIdentifier(identifier) {
    return identifier?.idName === ID_NAME.KBO;
  }

  isOvoCodeIdentifier(identifier) {
    return identifier?.idName === ID_NAME.OVO;
  }

  get organizationIdentifiers() {
    return this.model.organization.hasMany('identifiers').value();
  }

  get kboIdentifier() {
    return this.organizationIdentifiers.find((id) => this.isKboIdentifier(id));
  }

  get ovoIdentifier() {
    return this.organizationIdentifiers.find((id) =>
      this.isOvoCodeIdentifier(id),
    );
  }

  get expiredExpectedEndDate() {
    const expectedEndDate = this.model.organization.expectedEndDate;
    return expectedEndDate && expectedEndDate < new Date();
  }

  get contentThemesString() {
    const contentThemes = this.model.contentThemes;
    if (!contentThemes || !contentThemes.length) {
      return '';
    }
    return contentThemes.map((theme) => theme.label).join(', ');
  }
}
