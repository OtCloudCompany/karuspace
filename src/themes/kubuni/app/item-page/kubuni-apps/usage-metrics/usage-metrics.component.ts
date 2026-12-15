import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
} from '@angular/core';
import { DSpaceObject } from 'src/app/core/shared/dspace-object.model';
import { UsageReport } from 'src/app/core/statistics/models/usage-report.model';
import { UsageReportDataService } from 'src/app/core/statistics/usage-report-data.service';

@Component({
  selector: 'ds-usage-metrics',
  standalone: true,
  imports: [],
  templateUrl: './usage-metrics.component.html',
  styleUrl: './usage-metrics.component.scss',
})
export class UsageMetricsComponent implements OnInit {

  @Input() item: DSpaceObject;

  @Output() reportLoaded = new EventEmitter<UsageReport[]>();

  usageReport: UsageReport[] | null;
  retrievedMonths: string[] = [];
  dataList: any[] = [];
  reportsLoaded = false;

  totalViews: number;
  totalDownloads: number;
  topCountries: UsageReport;
  topCities: UsageReport;
  countriesMapData = [];
  countriesTableData = [];
  citiesTableData = [];
  cityNames = [];
  cityViews = [];

  constructor(private usageReportDataService: UsageReportDataService) {}

  ngOnInit(): void {
    const report = this.usageReportDataService.searchStatistics(this.item._links.self.href, 0, 10);
    report.subscribe((uReport: UsageReport[]) => {
      this.usageReport = uReport;
      uReport.forEach( repo =>{
        if (repo.reportType === 'TotalVisits'){
          this.totalViews = repo.points.reduce(
            (sum, item) => sum + Number(item.values['views']), 0);
        } else if (repo.reportType === 'TotalVisitsPerMonth'){
          this.retrievedMonths = repo.points.map(item => item.label);
          this.dataList = repo.points.map(item => item.values['views']);
        } else if (repo.reportType === 'TotalDownloads'){
          this.totalDownloads = repo.points.reduce(
            (sum, item) => sum + Number(item.values['views']), 0);
        } else if (repo.reportType === 'TopCountries'){
          repo.points.forEach((item, indexNum) => {
            this.countriesMapData.push([item.id.toLowerCase(), item.values['views']]);
            this.countriesTableData.push({
              'indexNum': Number(indexNum) + 1,
              'countryLabel': item.label,
              'value': item.values['views'],
            });
          });
        } else if (repo.reportType === 'TopCities'){
          repo.points.forEach((item, indexNum) => {
            this.cityNames.push(item.label);
            this.cityViews.push(item.values['views']);
            this.citiesTableData.push({
              'indexNum': Number(indexNum) + 1,
              'cityLabel': item.label,
              'value': item.values['views'],
            });
          });
        }
      });
      this.reportLoaded.emit(uReport);
      this.reportsLoaded = true;
    });
  }

  /** Monthly views as an SVG path (100 x 30 box) for the small trend line */
  get sparkLine(): string {
    const values = (this.dataList || []).map((v: any) => Number(v) || 0);
    if (values.length < 2) {
      return '';
    }
    const max = Math.max(...values, 1);
    return values.map((v: number, i: number) => {
      const x = (i / (values.length - 1)) * 100;
      const y = 28 - (v / max) * 26;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
  }

  /** The same line closed along the bottom, used for the soft fill under it */
  get sparkArea(): string {
    return this.sparkLine ? `${this.sparkLine} L100 30 L0 30 Z` : '';
  }

  get sparkRange(): string {
    const months = this.retrievedMonths || [];
    return months.length > 1 ? `${months[0]} – ${months[months.length - 1]}` : '';
  }

  /** Top three countries with their share of the leading country, for the bars */
  get leadingCountries(): { label: string, value: number, share: number }[] {
    const rows = (this.countriesTableData || []).slice(0, 3);
    const max = Math.max(...rows.map((row: any) => Number(row.value) || 0), 1);
    return rows.map((row: any) => ({ label: row.countryLabel, value: Number(row.value) || 0, share: Math.round(((Number(row.value) || 0) / max) * 100) }));
  }

  extractDateParts(dateStr: string): number[] {
    // Grants, memberships and copyrights may have no issue date
    if (!dateStr) { return []; }
    return dateStr.split('-').map(part => parseInt(part, 10));
  }
}
