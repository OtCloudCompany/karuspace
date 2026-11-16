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
import { RouterLink } from '@angular/router';
import { RemoteData } from '@dspace/core/data/remote-data';
import { PaginationComponentOptions } from '@dspace/core/pagination/pagination-component-options.model';
import { DSpaceObjectType } from '@dspace/core/shared/dspace-object-type.model';
import { Item } from '@dspace/core/shared/item.model';
import { PaginatedSearchOptions } from '@dspace/core/shared/search/models/paginated-search-options.model';
import { TranslateModule } from '@ngx-translate/core';
import {
  filter,
  take,
} from 'rxjs/operators';
import { getItemPageRoute } from '@dspace/core/router/utils/dso-route.utils';
import { SearchService } from 'src/app/shared/search/search.service';

export interface KaruRelatedLink {
  title: string;
  route: string;
  meta: string;
}

/** Escapes a value for use inside a quoted Solr phrase */
export function karuSolrPhrase(value: string): string {
  return '"' + (value || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

/**
 * A short list of other items matching a search query (e.g. same supervisor or department).
 * Only loads in the browser, so it never slows down server-side rendering, and renders
 * nothing at all when there are no other matching items.
 */
@Component({
  selector: 'ds-karu-related-items',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslateModule],
  templateUrl: './karu-related-items.component.html',
})
export class KaruRelatedItemsComponent implements OnInit {
  /** The item being viewed; it is left out of the list */
  @Input() item: Item;
  /** Already translated heading */
  @Input() heading: string;
  /** Discovery query, e.g. dc.contributor.advisor:"Kamiri, Hellen Wangechi" */
  @Input() query: string;
  /** How many items to list */
  @Input() max = 4;

  links = signal<KaruRelatedLink[]>([]);
  total = signal(0);

  constructor(
    protected searchService: SearchService,
    @Inject(PLATFORM_ID) protected platformId: any,
  ) {
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId) || !this.query) {
      return;
    }
    const pagination = Object.assign(new PaginationComponentOptions(), {
      id: 'karu-rel',
      pageSize: this.max + 1,
      currentPage: 1,
    });
    this.searchService.search(
      new PaginatedSearchOptions({
        query: this.query,
        dsoTypes: [DSpaceObjectType.ITEM],
        pagination,
      }),
    ).pipe(
      filter((rd: RemoteData<any>) => rd.hasCompleted),
      take(1),
    ).subscribe((rd: RemoteData<any>) => {
      if (!rd.hasSucceeded || !rd.payload) {
        return;
      }
      const others: Item[] = (rd.payload.page || [])
        .map((result: any) => result.indexableObject as Item)
        .filter((other: Item) => other && other.uuid !== this.item?.uuid);
      const includesSelf = others.length < (rd.payload.page || []).length;
      this.total.set(Math.max((rd.payload.totalElements || 0) - (includesSelf ? 1 : 0), 0));
      this.links.set(others.slice(0, this.max).map((other: Item) => ({
        title: other.firstMetadataValue('dc.title') || other.name,
        route: getItemPageRoute(other),
        meta: [
          other.firstMetadataValue('dc.contributor.author'),
          (other.firstMetadataValue('dc.date.issued') || '').substring(0, 4),
        ].filter((part: string) => !!part).join(' · '),
      })));
    });
  }
}
