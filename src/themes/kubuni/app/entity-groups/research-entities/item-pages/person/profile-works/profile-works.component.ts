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
import { EntityTypeDataService } from '@dspace/core/data/entity-type-data.service';
import { FindListOptions } from '@dspace/core/data/find-list-options.model';
import { PaginatedList } from '@dspace/core/data/paginated-list.model';
import { RelationshipDataService } from '@dspace/core/data/relationship-data.service';
import { RelationshipTypeDataService } from '@dspace/core/data/relationship-type-data.service';
import { RemoteData } from '@dspace/core/data/remote-data';
import { PaginationComponentOptions } from '@dspace/core/pagination/pagination-component-options.model';
import { DSpaceObjectType } from '@dspace/core/shared/dspace-object-type.model';
import { Item } from '@dspace/core/shared/item.model';
import { ItemType } from '@dspace/core/shared/item-relationships/item-type.model';
import { Relationship } from '@dspace/core/shared/item-relationships/relationship.model';
import { RelationshipType } from '@dspace/core/shared/item-relationships/relationship-type.model';
import { PaginatedSearchOptions } from '@dspace/core/shared/search/models/paginated-search-options.model';
import {
  NgbNav,
  NgbNavContent,
  NgbNavItem,
  NgbNavLink,
  NgbNavOutlet,
} from '@ng-bootstrap/ng-bootstrap';
import {
  TranslateModule,
  TranslateService,
} from '@ngx-translate/core';
import {
  forkJoin,
  Observable,
  of,
} from 'rxjs';
import {
  catchError,
  filter,
  map,
  switchMap,
  take,
  timeout,
} from 'rxjs/operators';
import { RelatedItemsComponent } from 'src/app/item-page/simple/related-items/related-items-component';
import { ThemedConfigurationSearchPageComponent } from 'src/app/search-page/themed-configuration-search-page.component';
import { SearchService } from 'src/app/shared/search/search.service';

export interface ProfileWorksTab {
  /** Relation label from the profile's side (e.g. isPublicationOfAuthor), or 'supervised' */
  id: string;
  /** Text of the tab (already translated) */
  label: string;
  count: number;
  /** Where the tab's list comes from: a discovery search (with filters) or the relationships themselves */
  mode: 'search' | 'relation';
  /** search mode: fixed discovery filter, e.g. f.isAuthorOfPublication=<uuid>,equals */
  fixedFilter?: string;
  configuration?: string;
  /** search mode: show the filter sidebar beside the list */
  sidebar?: boolean;
  /** relation mode: relation label used with /relationships/search/byLabel */
  relationLabel?: string;
  order: number;
}

/**
 * Order of the tabs, and the translation key of their names. Relation labels are read from the
 * profile's side. A relation that is not listed here still gets a tab (after these), named
 * after its entity type, so a new entity type linked to scholars needs no code change.
 */
export const PROFILE_TAB_ORDER: { [relationLabel: string]: { label: string, order: number } } = {
  isPublicationOfAuthor: { label: 'karu.profile.tab.publications', order: 10 },
  isPresentationOfAuthor: { label: 'karu.profile.tab.presentations', order: 20 },
  isConferencePresentationOfAuthor: { label: 'karu.profile.tab.conferencePresentations', order: 25 },
  isPatentOfInventor: { label: 'karu.profile.tab.patents', order: 30 },
  isProjectOfPrincipalInvestigator: { label: 'karu.profile.tab.grantsPI', order: 40 },
  isProjectOfCoInvestigator: { label: 'karu.profile.tab.grantsCoI', order: 45 },
  isProjectOfPerson: { label: 'karu.profile.tab.projects', order: 50 },
  supervised: { label: 'karu.profile.tab.supervised', order: 55 },
  isThesisOfAuthor: { label: 'karu.profile.tab.theses', order: 60 },
  isMembershipOfMember: { label: 'karu.profile.tab.memberships', order: 70 },
  isNewspaperArticleOfAuthor: { label: 'karu.profile.tab.newspaperArticles', order: 80 },
  isNewsletterOfAuthor: { label: 'karu.profile.tab.newsletters', order: 85 },
  isGraduationBookletOfAuthor: { label: 'karu.profile.tab.graduationBooklets', order: 90 },
};

/**
 * Relations that get no tab of their own:
 *  - isOrgUnitOfPerson: the scholar's department, already shown in the profile details.
 *  - isThesisOfAdvisor: theses supervised are listed by supervisor name in the "Theses
 *    supervised" tab, which covers both plain-text names and names linked to the profile.
 */
export const PROFILE_TAB_SKIP = ['isOrgUnitOfPerson', 'isThesisOfAdvisor'];

/**
 * The works and records of a scholar, one tab per entity type linked to the profile, built like
 * DSpace's own tabbed related-entities search. A tab is only shown when it has something in it.
 *
 * The tabs are not hard-coded: every relationship type the repository defines for Person
 * entities is looked up, and each one the profile has items for becomes a tab. When the
 * repository's discovery has a search filter for that relation (e.g. isAuthorOfPublication),
 * the tab is a full search with the filter sidebar; when it has none yet, the tab lists the
 * linked items straight from the relationships. Adding a filter to discovery.xml later
 * upgrades the tab to a search without any change here.
 *
 * "Theses supervised" is the one tab not built from a relation: it matches theses on the
 * supervisor name, which covers both plain-text names and names linked to the profile. It has
 * no filter sidebar: the Supervisor filter there would list this person a second time, already
 * ticked, and unticking it emptied the list.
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
    RelatedItemsComponent,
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
    protected relationshipService: RelationshipDataService,
    protected relationshipTypeService: RelationshipTypeDataService,
    protected entityTypeService: EntityTypeDataService,
    protected translate: TranslateService,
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
    const supervised: ProfileWorksTab = {
      id: 'supervised', label: this.labelFor('supervised'), count: 0, order: this.orderFor('supervised'),
      mode: 'search', fixedFilter: `f.supervisor=${name},equals`, configuration: 'default', sidebar: false,
    };
    forkJoin([
      this.searchCount(supervised.fixedFilter, supervised.configuration).pipe(
        map((count: number) => Object.assign(supervised, { count: count || 0 })),
      ),
      this.relationTabs(),
    ]).subscribe(([sup, related]: [ProfileWorksTab, ProfileWorksTab[]]) => {
      const shown = [sup, ...related]
        .filter((t: ProfileWorksTab) => t.count > 0)
        .sort((a: ProfileWorksTab, b: ProfileWorksTab) => a.order - b.order || a.label.localeCompare(b.label));
      this.tabs.set(shown);
      const fromAddress = this.route.snapshot.queryParams.tab;
      this.activeTab.set(shown.some((t: ProfileWorksTab) => t.id === fromAddress) ? fromAddress : shown[0]?.id);
    });
  }

  /**
   * One tab for each relationship type the repository defines for Person entities, with its count.
   */
  private relationTabs(): Observable<ProfileWorksTab[]> {
    return this.entityTypeService.getEntityTypeByLabel('Person').pipe(
      filter((rd: RemoteData<ItemType>) => rd.hasCompleted),
      take(1),
      switchMap((personRD: RemoteData<ItemType>) => {
        if (!personRD.hasSucceeded) {
          return of([]);
        }
        const personId = String(personRD.payload.id);
        return this.relationshipTypeService.searchByEntityType('Person', true, true).pipe(
          take(1),
          map((list: PaginatedList<RelationshipType>) => this.labelsFromProfileSide(list?.page || [], personId)),
        );
      }),
      switchMap((sides: { own: string, other: string }[]) => sides.length ? forkJoin(sides.map((s) => this.relationTab(s.own, s.other))) : of([])),
      timeout(30000),
      catchError(() => of([])),
    );
  }

  /**
   * For each relationship type, the label on the profile's side (used to list the linked items,
   * e.g. isPublicationOfAuthor) and the label on the other side (the name of the discovery
   * filter, e.g. isAuthorOfPublication). Types with the same label are merged.
   */
  private labelsFromProfileSide(types: RelationshipType[], personId: string): { own: string, other: string }[] {
    const isPerson = (href: string) => !!href && href.replace(/\/$/, '').split('/').pop() === personId;
    const seen = new Set<string>();
    return types
      .map((t: RelationshipType) => {
        const left = isPerson(t._links?.leftType?.href);
        const right = isPerson(t._links?.rightType?.href);
        if (left === right) {
          return null;
        }
        return left ? { own: t.leftwardType, other: t.rightwardType } : { own: t.rightwardType, other: t.leftwardType };
      })
      .filter((s) => !!s && !PROFILE_TAB_SKIP.includes(s.own) && !seen.has(s.own) && !!seen.add(s.own));
  }

  /**
   * A tab for one relation: a discovery search when the repository has a filter for it,
   * otherwise the list of linked items.
   */
  private relationTab(own: string, other: string): Observable<ProfileWorksTab> {
    const base = { id: own, label: this.labelFor(own), order: this.orderFor(own) };
    const fixedFilter = `f.${other}=${this.item.id},equals`;
    return this.searchCount(fixedFilter, 'default-relationships').pipe(
      switchMap((count: number) => count !== null
        ? of({ ...base, count, mode: 'search', fixedFilter, configuration: 'default-relationships', sidebar: true } as ProfileWorksTab)
        : this.relationCount(own).pipe(map((n: number) => ({ ...base, count: n, mode: 'relation', relationLabel: own } as ProfileWorksTab))),
      ),
    );
  }

  /** Number of search results, or null when discovery refused the search (no such filter) */
  private searchCount(fixedFilter: string, configuration: string): Observable<number> {
    return this.searchService.search(new PaginatedSearchOptions({
      configuration,
      fixedFilter,
      dsoTypes: [DSpaceObjectType.ITEM],
      pagination: Object.assign(new PaginationComponentOptions(), { id: `kpw-${fixedFilter.slice(2, 30)}`, pageSize: 1, currentPage: 1 }),
    })).pipe(
      filter((rd: RemoteData<any>) => rd.hasCompleted),
      take(1),
      map((rd: RemoteData<any>) => rd.hasSucceeded ? (rd.payload?.totalElements || 0) : null),
      catchError(() => of(null)),
    );
  }

  /** Number of items linked to the profile through one relation */
  private relationCount(label: string): Observable<number> {
    return this.relationshipService.getItemRelationshipsByLabel(this.item, label,
      Object.assign(new FindListOptions(), { elementsPerPage: 1, currentPage: 1 }), true, false).pipe(
      filter((rd: RemoteData<PaginatedList<Relationship>>) => rd.hasCompleted),
      take(1),
      map((rd: RemoteData<PaginatedList<Relationship>>) => rd.hasSucceeded ? (rd.payload?.totalElements || 0) : 0),
      catchError(() => of(0)),
    );
  }

  private orderFor(label: string): number {
    return PROFILE_TAB_ORDER[label]?.order ?? 100;
  }

  /**
   * Name of a tab: its translation when there is one, otherwise made from the entity type in the
   * relation label (isNewspaperArticleOfAuthor -> "Newspaper articles").
   */
  private labelFor(label: string): string {
    const key = PROFILE_TAB_ORDER[label]?.label || `karu.profile.tab.${label}`;
    const text = this.translate.instant(key);
    if (text && text !== key) {
      return text;
    }
    const entity = label.replace(/^is/, '').replace(/Of[A-Z][A-Za-z]*$/, '');
    const words = entity.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
    return words.charAt(0).toUpperCase() + words.slice(1) + (words.endsWith('s') ? '' : 's');
  }
}
