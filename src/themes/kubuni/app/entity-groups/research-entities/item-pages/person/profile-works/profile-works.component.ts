import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Inject,
  Input,
  OnInit,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import {
  ActivatedRoute,
  Router,
} from '@angular/router';
import { RemoteData } from '@dspace/core/data/remote-data';
import { PaginationComponentOptions } from '@dspace/core/pagination/pagination-component-options.model';
import { DSpaceObjectType } from '@dspace/core/shared/dspace-object-type.model';
import { Item } from '@dspace/core/shared/item.model';
import { PaginatedSearchOptions } from '@dspace/core/shared/search/models/paginated-search-options.model';
import {
  NgbNav,
  NgbNavContent,
  NgbNavItem,
  NgbNavLink,
  NgbNavOutlet,
} from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import {
  filter,
  take,
} from 'rxjs/operators';
import { ThemedConfigurationSearchPageComponent } from 'src/app/search-page/themed-configuration-search-page.component';
import { SearchService } from 'src/app/shared/search/search.service';

export interface ProfileWorksTab {
  id: string;
  /** Translation key of the tab label */
  label: string;
  /** Fixed discovery filter, e.g. f.isAuthorOfPublication=<uuid>,equals */
  fixedFilter: string;
  configuration: string;
  /** Show the filter sidebar beside the list */
  sidebar: boolean;
  count: number;
}

/**
 * The works of a scholar, one tab per kind of related work, built like DSpace's own
 * tabbed related-entities search. A tab is only shown when it has something in it.
 *
 *  - Publications: items linked to the profile as author.
 *  - Theses supervised: theses whose supervisor is this person. Matched on the supervisor
 *    name, which covers both plain-text names and names linked to the profile. It has no
 *    filter sidebar: the Supervisor filter there would list this person a second time, already
 *    ticked, and unticking it emptied the list.
 */
@Component({
  selector: 'ds-karu-profile-works',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgbNav,
    NgbNavContent,
    NgbNavItem,
    NgbNavLink,
    NgbNavOutlet,
    ThemedConfigurationSearchPageComponent,
    TranslateModule,
  ],
  templateUrl: './profile-works.component.html',
})
export class ProfileWorksComponent implements OnInit {
  @Input() item: Item;

  tabs = signal<ProfileWorksTab[]>([]);
  activeTab = signal<string>(null);

  constructor(
    protected searchService: SearchService,
    protected route: ActivatedRoute,
    protected router: Router,
    @Inject(PLATFORM_ID) protected platformId: any,
  ) {
  }

  /**
   * Same behaviour as DSpace's tabbed related-entities search: the open tab lives in the page
   * address (?tab=...), and switching tabs drops the previous tab's page number, filters and
   * search words. Without this, being on page 2 of the publications (or having a filter ticked)
   * carried over to the next tab and left it showing nothing.
   */
  onTabChange(event: { nextId: string }): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: event.nextId, 'spc.page': 1 },
    });
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.route.queryParams.subscribe((params: { tab?: string }) => {
      if (params.tab && this.tabs().some((t: ProfileWorksTab) => t.id === params.tab)) {
        this.activeTab.set(params.tab);
      }
    });
    const name = `${this.item.firstMetadataValue('person.familyName')}, ${this.item.firstMetadataValue('person.givenName')}`;
    const candidates: ProfileWorksTab[] = [
      { id: 'publications', label: 'karu.profile.tab.publications', fixedFilter: `f.isAuthorOfPublication=${this.item.id},equals`, configuration: 'default-relationships', sidebar: true, count: 0 },
      { id: 'supervised', label: 'karu.profile.tab.supervised', fixedFilter: `f.supervisor=${name},equals`, configuration: 'default', sidebar: false, count: 0 },
    ];
    let pending = candidates.length;
    candidates.forEach((tab: ProfileWorksTab) => {
      this.searchService.search(new PaginatedSearchOptions({
        configuration: tab.configuration,
        fixedFilter: tab.fixedFilter,
        dsoTypes: [DSpaceObjectType.ITEM],
        pagination: Object.assign(new PaginationComponentOptions(), { id: `kpw-${tab.id}`, pageSize: 1, currentPage: 1 }),
      })).pipe(
        filter((rd: RemoteData<any>) => rd.hasCompleted),
        take(1),
      ).subscribe((rd: RemoteData<any>) => {
        tab.count = rd.hasSucceeded ? (rd.payload?.totalElements || 0) : 0;
        if (--pending === 0) {
          const shown = candidates.filter((t: ProfileWorksTab) => t.count > 0);
          this.tabs.set(shown);
          const fromAddress = this.route.snapshot.queryParams.tab;
          this.activeTab.set(shown.some((t: ProfileWorksTab) => t.id === fromAddress) ? fromAddress : shown[0]?.id);
        }
      });
    });
  }
}
