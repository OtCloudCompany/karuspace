import { AsyncPipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { ProfileWorksComponent } from './profile-works/profile-works.component';
import { ProfileImpactComponent } from './profile-impact/profile-impact.component';
import { RelatedItemsComponent } from 'src/app/item-page/simple/related-items/related-items-component';
import { ThemedResultsBackButtonComponent } from 'src/app/shared/results-back-button/themed-results-back-button.component';
import { ThemedThumbnailComponent } from 'src/app/thumbnail/themed-thumbnail.component';

import { Context } from '../../../../../../../app/core/shared/context.model';
import { ViewMode } from '../../../../../../../app/core/shared/view-mode.model';
import { PersonComponent as BaseComponent } from '../../../../../../../app/entity-groups/research-entities/item-pages/person/person.component';
import { listableObjectComponent } from '../../../../../../../app/shared/object-collection/shared/listable-object/listable-object.decorator';
import { TruncatableComponent } from 'src/app/shared/truncatable/truncatable.component';
import { TruncatablePartComponent } from 'src/app/shared/truncatable/truncatable-part/truncatable-part.component';
import { StripLineBreaksPipe } from 'src/themes/kubuni/app/otcloud-apps/strip-line-breaks.pipe';

@listableObjectComponent('Person', ViewMode.StandalonePage, Context.Any, 'kubuni')
@Component({
  selector: 'ds-person',
  styleUrls: ['../../../../../../../app/entity-groups/research-entities/item-pages/person/person.component.scss'],
  templateUrl: './person.component.html',
  imports: [
    AsyncPipe,
    RelatedItemsComponent,
    RouterLink,
    ProfileWorksComponent,
    ProfileImpactComponent,
    ThemedResultsBackButtonComponent,
    ThemedThumbnailComponent,
    TranslateModule, TruncatableComponent,
    TruncatablePartComponent, StripLineBreaksPipe
  ],
})
export class PersonComponent extends BaseComponent implements OnInit {
  shareLinks: { facebook: string; twitter: string; linkedin: string; email: string } = {
    facebook: '',
    twitter: '',
    linkedin: '',
    email: '',
  };
  identifierURLs: string[];
  handleIdentifier: string;
  shortBio: string;
  givenName: string;
  familyName: string;
  fullName: string;
  salutation = '';
  /** Job titles, department and school for the line under the name */
  summaryParts: string[] = [];
  interests: string[] = [];
  detailRows: { label: string, values: string[] }[] = [];
  profileLinks: { name: string, id: string, url: string, icon: string }[] = [];

  ngOnInit(): void {
    super.ngOnInit();
    this.familyName = this.object.firstMetadataValue(['person.familyName']);
    this.givenName = this.object.firstMetadataValue(['person.givenName']);
    this.fullName = `${this.familyName}, ${this.givenName}`;
    this.shortBio = this.object.firstMetadataValue(['person.shortBio']);
    this.identifierURLs = this.object.allMetadataValues(['dc.identifier.uri']);
    this.handleIdentifier = this.identifierURLs[this.identifierURLs.length - 1];
    const all = (field: string) => (this.object.allMetadataValues([field]) || []).map((v: string) => (v || '').trim()).filter((v: string) => !!v);
    this.salutation = (this.object.firstMetadataValue('person.salutation') || '').trim();
    this.summaryParts = [...all('person.jobTitle'), ...all('person.affiliation.department').slice(0, 1)];
    this.interests = all('person.subjectInterest');
    this.detailRows = [
      { label: 'item.page.person.affiliation.department', values: all('person.affiliation.department') },
      { label: 'item.page.person.affiliation.faculty', values: [...all('person.affiliation.school'), ...all('person.affiliation.faculty')] },
      { label: 'item.page.person.affiliation.institutionName', values: all('person.affiliation.institutionName') },
      { label: 'item.page.person.specialty', values: all('person.specialty') },
      { label: 'item.page.person.academicQualifications', values: all('person.academicQualification') },
      { label: 'item.page.person.knowsLanguage', values: all('person.knowsLanguage').map((code: string) => this.getLanguageName(code)) },
    ].filter((row: { label: string, values: string[] }) => row.values.length > 0);
    const orcid = all('person.identifier.orcid')[0];
    const scholar = all('person.identifier.gsid')[0];
    const linkedin = all('person.identifier.linkedin')[0];
    this.profileLinks = [
      orcid ? { name: 'ORCID', id: orcid.replace(/^https?:\/\/orcid\.org\//, ''), url: orcid, icon: 'fab fa-orcid' } : null,
      scholar ? { name: 'Google Scholar', id: 'scholar.google.com', url: scholar, icon: 'fas fa-graduation-cap' } : null,
      linkedin ? { name: 'LinkedIn', id: linkedin.replace(/^https?:\/\/(www\.)?linkedin\.com\/in\//, '').replace(/\/$/, ''), url: linkedin, icon: 'fab fa-linkedin' } : null,
    ].filter((link: any) => !!link && /^https?:\/\//.test(link.url));
    this.shareLinks = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${this.handleIdentifier}`,
      twitter: `https://twitter.com/intent/tweet?text=${this.fullName}&url=${this.handleIdentifier}`,
      linkedin: `https://www.linkedin.com/shareArticle?mini=true&url=${this.handleIdentifier}&title=${this.fullName}&summary=${this.shortBio}`,
      email: `mailto:?subject=${encodeURIComponent(`Check out this Researcher Profile: ${this.fullName}`)}&body=${encodeURIComponent(
        `Interesting Profile: ${this.fullName}\n\nRead it here: ${this.handleIdentifier}`,
      )}`,
    };
  }

  /**
   * Converts an ISO language code to its full English display name.
   * @param isoCode standard ISO language code
   * @returns full language name in English
   */
  getLanguageName(isoCode: string): string {
    try {
      const displayNames = new Intl.DisplayNames(['en'], { type: 'language' });
      return displayNames.of(isoCode) || isoCode;
    } catch (e) {
      return isoCode;
    }
  }
}
