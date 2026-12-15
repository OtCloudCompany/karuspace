import { DecimalPipe, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, Inject, Input, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RemoteData } from '@dspace/core/data/remote-data';
import { PaginationComponentOptions } from '@dspace/core/pagination/pagination-component-options.model';
import { getItemPageRoute } from '@dspace/core/router/utils/dso-route.utils';
import { DSpaceObjectType } from '@dspace/core/shared/dspace-object-type.model';
import { Item } from '@dspace/core/shared/item.model';
import { PaginatedSearchOptions } from '@dspace/core/shared/search/models/paginated-search-options.model';
import { TranslateModule } from '@ngx-translate/core';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, filter, map, take, timeout } from 'rxjs/operators';
import { UsageReport } from 'src/app/core/statistics/models/usage-report.model';
import { UsageReportDataService } from 'src/app/core/statistics/usage-report-data.service';
import { SearchService } from 'src/app/shared/search/search.service';

interface WorkStat { title: string; route: string; views: number; downloads: number; }

/**
 * Impact dashboard for a scholar profile. Everything comes from what the repository already
 * exposes: discovery gives the counts and the list of works, and the standard usage-statistics
 * REST reports (TotalVisits, TotalDownloads, TotalVisitsPerMonth, TopCountries) of each
 * publication are added up in the browser. No backend code or extra endpoint is involved.
 *
 * Views and downloads cover the scholar's own publications and presentations (up to 100 of
 * each), not the theses they
 * supervised, because those belong to the student.
 */
@Component({
  selector: 'ds-karu-profile-impact',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, RouterLink, TranslateModule],
  templateUrl: './profile-impact.component.html',
})
export class ProfileImpactComponent implements OnInit {
  @Input() item: Item;

  publications = signal(0);
  presentations = signal(0);
  supervised = signal(0);
  views = signal(0);
  downloads = signal(0);
  statsReady = signal(false);
  open = signal(false);
  firstYear = signal<number>(null);
  lastYear = signal<number>(null);
  countries = signal<{ label: string, value: number, share: number }[]>([]);
  countryCount = signal(0);
  topWorks = signal<WorkStat[]>([]);
  months = signal<string[]>([]);
  line = signal('');
  area = signal('');

  constructor(
    protected searchService: SearchService,
    protected usage: UsageReportDataService,
    @Inject(PLATFORM_ID) protected platformId: any,
  ) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const name = `${this.item.firstMetadataValue('person.familyName')}, ${this.item.firstMetadataValue('person.givenName')}`;
    const toItems = (rd: RemoteData<any>): Item[] => (rd.payload?.page || []).map((r: any) => r.indexableObject as Item).filter((i: Item) => !!i?._links?.self);
    forkJoin([
      this.find(`f.isAuthorOfPublication=${this.item.id},equals`, 'default-relationships'),
      // These fail (and count as none) until the backend has the matching discovery filter
      this.find(`f.isAuthorOfPresentation=${this.item.id},equals`, 'default-relationships'),
      this.find(`f.isAuthorOfConferencePresentation=${this.item.id},equals`, 'default-relationships'),
    ]).subscribe(([pubRD, presRD, confRD]: RemoteData<any>[]) => {
      const pubs = toItems(pubRD);
      const pres = [...toItems(presRD), ...toItems(confRD)];
      this.publications.set(pubRD.payload?.totalElements || pubs.length);
      this.presentations.set((presRD.payload?.totalElements || 0) + (confRD.payload?.totalElements || 0) || pres.length);
      const items: Item[] = [...pubs, ...pres];
      const years = items.map((i: Item) => parseInt((i.firstMetadataValue('dc.date.issued') || '').slice(0, 4), 10)).filter((y: number) => y > 1900);
      if (years.length) {
        this.firstYear.set(Math.min(...years));
        this.lastYear.set(Math.max(...years));
      }
      this.loadUsage(items);
    });
    this.find(`f.supervisor=${name},equals`, 'default').subscribe((rd: RemoteData<any>) => this.supervised.set(rd.payload?.totalElements || 0));
  }

  private find(fixedFilter: string, configuration: string): Observable<RemoteData<any>> {
    return this.searchService.search(new PaginatedSearchOptions({
      configuration,
      fixedFilter,
      dsoTypes: [DSpaceObjectType.ITEM],
      pagination: Object.assign(new PaginationComponentOptions(), { id: 'kpi-' + fixedFilter.slice(0, 20), pageSize: 100, currentPage: 1 }),
    })).pipe(filter((rd: RemoteData<any>) => rd.hasCompleted), take(1));
  }

  private loadUsage(items: Item[]): void {
    if (!items.length) {
      this.statsReady.set(true);
      return;
    }
    forkJoin(items.map((i: Item) => this.usage.searchStatistics(i._links.self.href, 0, 10).pipe(
      take(1),
      timeout(20000),
      catchError(() => of([] as UsageReport[])),
      map((reports: UsageReport[]) => ({ item: i, reports: reports || [] })),
    ))).subscribe((all) => {
      const sum = (r: UsageReport) => (r?.points || []).reduce((s, p) => s + Number(p.values?.['views'] || 0), 0);
      const works: WorkStat[] = [];
      const byCountry = new Map<string, number>();
      const byMonth = new Map<string, number>();
      let views = 0, downloads = 0;
      all.forEach(({ item, reports }) => {
        const find = (t: string) => reports.find((r: UsageReport) => r.reportType === t);
        const v = sum(find('TotalVisits'));
        const d = sum(find('TotalDownloads'));
        views += v; downloads += d;
        works.push({ title: item.firstMetadataValue('dc.title') || item.name, route: getItemPageRoute(item), views: v, downloads: d });
        (find('TopCountries')?.points || []).forEach((p) => byCountry.set(p.label, (byCountry.get(p.label) || 0) + Number(p.values?.['views'] || 0)));
        (find('TotalVisitsPerMonth')?.points || []).forEach((p) => byMonth.set(p.label, (byMonth.get(p.label) || 0) + Number(p.values?.['views'] || 0)));
      });
      this.views.set(views);
      this.downloads.set(downloads);
      this.topWorks.set(works.filter((w) => w.views > 0).sort((a, b) => b.views - a.views).slice(0, 3));
      const rows = [...byCountry.entries()].sort((a, b) => b[1] - a[1]);
      this.countryCount.set(rows.length);
      const max = Math.max(...rows.map((r) => r[1]), 1);
      this.countries.set(rows.slice(0, 4).map(([label, value]) => ({ label, value, share: Math.round((value / max) * 100) })));
      const monthRows = [...byMonth.entries()];
      this.months.set(monthRows.map((m) => m[0]));
      const vals = monthRows.map((m) => m[1]);
      if (vals.length > 1) {
        const top = Math.max(...vals, 1);
        const path = vals.map((v, i) => `${i ? 'L' : 'M'}${((i / (vals.length - 1)) * 100).toFixed(1)} ${(28 - (v / top) * 26).toFixed(1)}`).join(' ');
        this.line.set(path);
        this.area.set(`${path} L100 30 L0 30 Z`);
      }
      this.statsReady.set(true);
    });
  }
}
