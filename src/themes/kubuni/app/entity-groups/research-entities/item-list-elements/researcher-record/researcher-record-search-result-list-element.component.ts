import {
  AsyncPipe,
  NgClass,
} from '@angular/common';
import {
  Component,
  OnInit,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Context } from '@dspace/core/shared/context.model';
import { ViewMode } from '@dspace/core/shared/view-mode.model';
import { TranslateModule } from '@ngx-translate/core';
import { MetadataDirective } from 'src/app/shared/metadata.directive';
import { ThemedBadgesComponent } from 'src/app/shared/object-collection/shared/badges/themed-badges.component';
import { listableObjectComponent } from 'src/app/shared/object-collection/shared/listable-object/listable-object.decorator';
import { ItemSearchResultListElementComponent } from 'src/app/shared/object-list/search-result-list-element/item-search-result/item-types/item/item-search-result-list-element.component';
import { TruncatableComponent } from 'src/app/shared/truncatable/truncatable.component';
import { TruncatablePartComponent } from 'src/app/shared/truncatable/truncatable-part/truncatable-part.component';

/** One line of a record card: a label (translation key) and its values */
export interface RecordLine { label: string; values: string[]; }

/**
 * List card for the records researchers cite in funding applications: patents and copyrights,
 * grants (Project entities) and professional memberships. The plain item card only shows the
 * title, authors and date; this one shows what a reviewer looks for (the kind of right and its
 * number, the funder and amount, the professional body's country and the grade).
 */
@listableObjectComponent('PatentSearchResult', ViewMode.ListElement, Context.Any, 'kubuni')
@listableObjectComponent('MembershipSearchResult', ViewMode.ListElement, Context.Any, 'kubuni')
@listableObjectComponent('ProjectSearchResult', ViewMode.ListElement, Context.Any, 'kubuni')
@Component({
  selector: 'ds-karu-researcher-record-search-result-list-element',
  templateUrl: './researcher-record-search-result-list-element.component.html',
  standalone: true,
  imports: [
    AsyncPipe,
    MetadataDirective,
    NgClass,
    RouterLink,
    ThemedBadgesComponent,
    TranslateModule,
    TruncatableComponent,
    TruncatablePartComponent,
  ],
})
export class ResearcherRecordSearchResultListElementComponent extends ItemSearchResultListElementComponent implements OnInit {
  /** Short facts shown under the title, e.g. "Patent · No. KE 1234 · KIPI · Kenya · 2021" */
  facts: string[] = [];
  /** People lines, e.g. inventors, or principal investigators and co-investigators */
  people: RecordLine[] = [];

  ngOnInit(): void {
    super.ngOnInit();
    const one = (field: string) => (this.dso.firstMetadataValue(field) || '').trim();
    const all = (field: string) => (this.dso.allMetadataValues(field) || []).map((v: string) => (v || '').trim()).filter((v: string) => !!v);
    const year = (field: string) => one(field).slice(0, 4);
    const prefixed = (prefix: string, value: string) => value ? `${prefix} ${value}` : '';
    switch (this.dso.entityType) {
      case 'Patent':
        this.facts = [
          one('dc.type'),
          prefixed('No.', one('dc.identifier.patentnumber')),
          one('dc.publisher'),
          all('dc.coverage.spatial').join(', '),
          year('dc.date.issued'),
        ];
        this.people = [{ label: 'karu.record.inventors', values: all('dc.contributor.author') }];
        break;
      case 'Membership':
        this.facts = [
          one('dc.type'),
          one('organization.address.addressCountry'),
          prefixed('Since', year('dc.date.issued')),
          prefixed('No.', one('dc.identifier.other')),
        ];
        this.people = [{ label: 'karu.record.member', values: all('dc.contributor.other') }];
        break;
      default: {
        const amount = one('project.amount');
        const number = Number(amount.replace(/[, ]/g, ''));
        const years = [year('project.startDate'), year('project.endDate')].filter((y: string) => !!y);
        this.facts = [
          all('project.funder.name').join(', '),
          one('oaire.fundingStream'),
          prefixed('Grant', one('oaire.awardNumber')),
          amount ? [one('project.amount.currency'), isNaN(number) ? amount : number.toLocaleString('en')].filter((v) => !!v).join(' ') : '',
          [...new Set(years)].join('–'),
        ];
        this.people = [
          { label: 'karu.record.pi', values: all('project.investigator') },
          { label: 'karu.record.coi', values: all('dc.contributor.other') },
        ];
      }
    }
    this.facts = this.facts.filter((f: string) => !!f);
    this.people = this.people.filter((p: RecordLine) => p.values.length > 0);
  }
}
