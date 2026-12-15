import {
  AsyncPipe,
  isPlatformBrowser,
} from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Inject,
  Injector,
  Input,
  OnInit,
  PLATFORM_ID,
  signal,
  ViewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { BitstreamDataService } from '@dspace/core/data/bitstream-data.service';
import { PaginatedList } from '@dspace/core/data/paginated-list.model';
import { RemoteData } from '@dspace/core/data/remote-data';
import { Bitstream } from '@dspace/core/shared/bitstream.model';
import { BitstreamFormat } from '@dspace/core/shared/bitstream-format.model';
import { followLink } from '@dspace/core/shared/follow-link-config.model';
import { Item } from '@dspace/core/shared/item.model';
import { TranslateModule } from '@ngx-translate/core';
import {
  filter,
  take,
} from 'rxjs/operators';
import { CollectionsComponent } from 'src/app/item-page/field-components/collections/collections.component';
import { getItemPageRoute } from '@dspace/core/router/utils/dso-route.utils';
import { ThemedMediaViewerComponent } from 'src/app/item-page/media-viewer/themed-media-viewer.component';
import { ThemedFileSectionComponent } from 'src/app/item-page/simple/field-components/file-section/themed-file-section.component';
import { ThemedItemPageTitleFieldComponent } from 'src/app/item-page/simple/field-components/specific-field/title/themed-item-page-field.component';
import { ThemedMetadataRepresentationListComponent } from 'src/app/item-page/simple/metadata-representation-list/themed-metadata-representation-list.component';
import { ThemedThumbnailComponent } from 'src/app/thumbnail/themed-thumbnail.component';
import { UsageStatisticsComponent } from 'src/themes/kubuni/app/otcloud-apps/usage-statistics/usage-statistics.component';

import { CitationGeneratorComponent } from '../../kubuni-apps/citation-generator/citation-generator.component';
import { UsageMetricsComponent } from '../../kubuni-apps/usage-metrics/usage-metrics.component';
import {
  KaruRelatedItemsComponent,
  karuSolrPhrase,
} from '../karu-related-items/karu-related-items.component';

interface AbstractBlock {
  heading?: string;
  text: string;
}

interface MetaRow {
  label: string;
  values: string[];
}

interface NameLink {
  name: string;
  query: string;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LANGUAGES: { [code: string]: string } = {
  en: 'English', 'en_US': 'English', 'en_GB': 'English', sw: 'Kiswahili', fr: 'French', de: 'German', ar: 'Arabic',
};

/**
 * The shared KarUSpace item page layout. Every item type (thesis, publication, presentation,
 * newsletter, newspaper article and untyped items) renders through this one component, so a
 * field or design change is made once. Every block hides itself when the item has no value for it.
 */
@Component({
  selector: 'ds-karu-item-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AsyncPipe,
    CitationGeneratorComponent,
    CollectionsComponent,
      KaruRelatedItemsComponent,
    RouterLink,
    ThemedFileSectionComponent,
    ThemedItemPageTitleFieldComponent,
    ThemedMediaViewerComponent,
    ThemedMetadataRepresentationListComponent,
    ThemedThumbnailComponent,
    TranslateModule,
    UsageMetricsComponent,
    UsageStatisticsComponent,
  ],
  templateUrl: './karu-item-view.component.html',
})
export class KaruItemViewComponent implements OnInit {
  @Input() object: Item;

  itemPageRoute: string;
  isThesis = false;
  typeLabel: string;
  alternativeTitles: string[] = [];
  summaryParts: string[] = [];
  abstractBlocks: AbstractBlock[] = [];
  /** Long enough to fold; confirmed in the browser by measuring the rendered text */
  abstractIsLong = signal(false);
  @ViewChild('abstractBox') abstractBox: ElementRef<HTMLElement>;
  abstractExpanded = signal(false);
  subjects: string[] = [];
  description: string;
  handleUri: string;
  doi: string;
  doiUrl: string;
  /** dc.relation.uri links other than the DOI, e.g. the copy held by another repository */
  externalLinks: string[] = [];
  advisors: NameLink[] = [];
  aboutRows: MetaRow[] = [];
  rightsHolders: string[] = [];
  /** Creative Commons licence worked out from dc.rights.uri */
  licence: { uri: string, name: string, code: string, badge: string, summary: string } = null;
  /** e.g. "© 2025 Wachira Charles Mwangi" */
  copyrightLine: string;
  plainRights: string[] = [];
  titleQuery: string;
  departmentName: string;
  departmentQuery: string;

  /** True when the item has an audio or video file; shows the player above the abstract */
  hasAudioVideo = signal(false);
  /** The player is always available for audio/video, whatever mediaViewer is set to in config.yml */
  readonly avOptions = { image: false, video: true };

  constructor(
    protected bitstreamDataService: BitstreamDataService,
    protected injector: Injector,
    @Inject(PLATFORM_ID) protected platformId: any,
  ) {
  }

  ngOnInit(): void {
    const item = this.object;
    const all = (field: string | string[]) => (item.allMetadataValues(field) || []).map((v: string) => (v || '').trim()).filter((v: string) => !!v);
    const first = (field: string | string[]) => all(field)[0];

    this.itemPageRoute = getItemPageRoute(item);
    this.typeLabel = first('dc.type');
    this.isThesis = /thesis|dissertation/i.test(this.typeLabel || '') || first('dspace.entity.type') === 'Thesis';
    this.alternativeTitles = all('dc.title.alternative');

    // One-line summary under the title: who, what, where, when
    const authors = all(['dc.contributor.author', 'dc.creator']);
    const year = (first('dc.date.issued') || '').substring(0, 4);
    this.departmentName = first('dc.contributor.department');
    this.summaryParts = [
      authors.length > 3 ? `${authors.slice(0, 3).join('; ')} et al.` : authors.join('; '),
      this.departmentName,
      year,
    ].filter((part: string) => !!part);

    this.abstractBlocks = this.toAbstractBlocks(all('dc.description.abstract'));
    // Fold anything longer than about five lines. The browser then measures the folded text and
    // unfolds it again if it actually fits, so short abstracts never get a pointless button.
    this.abstractIsLong.set(this.abstractBlocks.reduce((n: number, b: AbstractBlock) => n + b.text.length, 0) > 380);
    if (isPlatformBrowser(this.platformId)) {
      afterNextRender(() => {
        const box = this.abstractBox?.nativeElement;
        if (box && this.abstractIsLong() && box.scrollHeight <= box.clientHeight + 2) {
          this.abstractIsLong.set(false);
        }
      }, { injector: this.injector });
    }
    this.subjects = Array.from(new Set(all('dc.subject')));
    this.description = all('dc.description').join(' ').replace(/\s+/g, ' ');

    const uris = all('dc.identifier.uri');
    this.handleUri = uris[uris.length - 1];
    this.doi = first('dc.identifier.doi');
    if (this.doi) {
      this.doiUrl = /^https?:\/\//i.test(this.doi) ? this.doi : `https://doi.org/${this.doi.replace(/^doi:\s*/i, '')}`;
      this.doi = this.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '');
    }

    const sameAsDoi = (u: string) => !!this.doiUrl && u.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').toLowerCase() === (this.doi || '').toLowerCase();
    this.externalLinks = Array.from(new Set(all('dc.relation.uri').filter((u: string) => /^https?:\/\//i.test(u) && !sameAsDoi(u))));

    this.advisors = all('dc.contributor.advisor').map((name: string) => ({
      name,
      query: `dc.contributor.advisor:${karuSolrPhrase(name)}`,
    }));

    const rows: MetaRow[] = [
      { label: 'karu.item.type', values: all('dc.type') },
      { label: 'item.page.department', values: all('dc.contributor.department') },
      { label: 'karu.item.date', values: all('dc.date.issued').slice(0, 1).map((d: string) => this.formatDate(d)) },
      { label: 'item.page.publisher', values: all('dc.publisher') },
      { label: 'item.page.journal-title', values: all('journal.title') },
      { label: 'karu.item.volume', values: all('journalvolume.identifier.name') },
      { label: 'item.page.issn', values: all(['dc.identifier.issn', 'journal.identifier.issn']) },
      { label: 'item.page.ispartof', values: all('dc.relation.ispartof') },
      { label: 'item.page.coverage.spatial', values: all('dc.coverage.spatial') },
      { label: 'item.page.format.extent', values: all('dc.format.extent') },
      { label: 'karu.item.language', values: all('dc.language.iso').map((code: string) => LANGUAGES[code] || code) },
    ];
    this.aboutRows = rows.filter((row: MetaRow) => row.values.length > 0);

    this.rightsHolders = all('dc.rights.holder');
    this.licence = this.toLicence(first('dc.rights.uri'), first('dc.rights'));
    // dc.rights repeats the licence name when there is a licence; show it only when it says something else
    this.plainRights = all('dc.rights').filter((value: string) => !this.licence || value !== this.licence.name);
    if (this.rightsHolders.length > 0) {
      const holders = this.rightsHolders.map((name: string) => this.naturalName(name));
      this.copyrightLine = `© ${year ? year + ' ' : ''}${holders.join(', ')}`;
    }

    const title = first('dc.title');
    this.titleQuery = title ? `dc.title:${karuSolrPhrase(title)}` : null;
    this.departmentQuery = this.departmentName ? `dc.contributor.department:${karuSolrPhrase(this.departmentName)}` : null;

    this.detectAudioVideo();
  }

  /**
   * Turns the stored abstract into paragraphs. Blank lines separate paragraphs; single line
   * breaks (left over from copying out of a PDF) are removed. A short line in capitals at the
   * start of a paragraph (e.g. IKISIRI / ABSTRACT in the Kiswahili theses) becomes a sub-heading.
   */
  protected toAbstractBlocks(values: string[]): AbstractBlock[] {
    const blocks: AbstractBlock[] = [];
    for (const value of values) {
      for (const paragraph of value.split(/\r?\n\s*\r?\n/)) {
        const lines = paragraph.split(/\r?\n/).map((line: string) => line.trim()).filter((line: string) => !!line);
        if (lines.length === 0) {
          continue;
        }
        let heading: string;
        if (lines.length > 1 && /^[A-Z][A-Z ]{3,29}$/.test(lines[0])) {
          heading = lines.shift();
        }
        blocks.push({ heading, text: lines.join(' ').replace(/\s+/g, ' ') });
      }
    }
    return blocks;
  }

  /** "Mwangi, Wachira Charles" -> "Wachira Charles Mwangi"; corporate names are left alone */
  protected naturalName(name: string): string {
    const parts = name.split(',').map((part: string) => part.trim());
    return parts.length === 2 && parts[1] && !/universit|office|department|school|institute/i.test(name)
      ? `${parts[1]} ${parts[0]}` : name;
  }

  /** Turns a Creative Commons URI into a short code, a badge and a one-line plain summary */
  protected toLicence(uri: string, name: string): { uri: string, name: string, code: string, badge: string, summary: string } {
    const match = /creativecommons\.org\/(licenses|publicdomain)\/([a-z-]+)\/(\d\.\d)/i.exec(uri || '');
    if (!match) {
      return uri ? { uri, name: name || uri, code: name || uri, badge: null, summary: null } : null;
    }
    const type = match[2].toLowerCase();
    const code = type === 'zero' ? `CC0 ${match[3]}` : type === 'mark' ? 'Public Domain Mark' : `CC ${type.toUpperCase()} ${match[3]}`;
    const terms: string[] = [];
    if (type.includes('by')) { terms.push('credit the author'); }
    if (type.includes('nc')) { terms.push('no commercial use'); }
    if (type.includes('nd')) { terms.push('no changes'); }
    if (type.includes('sa')) { terms.push('share alike'); }
    const summary = type === 'zero' || type === 'mark' ? 'No rights reserved' : `Free to share: ${terms.join(', ')}`;
    const badgeName = type === 'zero' ? 'cc-zero' : type === 'mark' ? 'publicdomain' : type;
    return {
      uri,
      name: name || code,
      code,
      badge: `https://mirrors.creativecommons.org/presskit/buttons/88x31/svg/${badgeName}.svg`,
      summary,
    };
  }

  /** 2026-10 -> October 2026, 2026-01-07 -> 7 January 2026, anything else unchanged */
  protected formatDate(value: string): string {
    const match = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(value || '');
    if (!match) {
      return value;
    }
    const month = match[2] ? MONTHS[parseInt(match[2], 10) - 1] : null;
    if (!month) {
      return match[1];
    }
    return match[3] ? `${parseInt(match[3], 10)} ${month} ${match[1]}` : `${month} ${match[1]}`;
  }

  /** Looks at the item's files (browser only) and switches the player on for audio or video */
  protected detectAudioVideo(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.bitstreamDataService.findAllByItemAndBundleName(this.object, 'ORIGINAL', { elementsPerPage: 20 }, true, true, followLink('format')).pipe(
      filter((rd: RemoteData<PaginatedList<Bitstream>>) => rd?.hasCompleted),
      take(1),
    ).subscribe((rd: RemoteData<PaginatedList<Bitstream>>) => {
      for (const bitstream of rd?.payload?.page || []) {
        bitstream.format?.pipe(
          filter((formatRD: RemoteData<BitstreamFormat>) => formatRD?.hasCompleted),
          take(1),
        ).subscribe((formatRD: RemoteData<BitstreamFormat>) => {
          if (/^(audio|video)\//.test(formatRD?.payload?.mimetype || '')) {
            this.hasAudioVideo.set(true);
          }
        });
      }
    });
  }
}
