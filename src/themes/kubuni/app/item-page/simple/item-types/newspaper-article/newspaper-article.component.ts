import { Component } from '@angular/core';
import { UntypedItemComponent as BaseComponent } from 'src/app/item-page/simple/item-types/untyped-item/untyped-item.component';
import { listableObjectComponent } from 'src/app/shared/object-collection/shared/listable-object/listable-object.decorator';
import { Item } from '@dspace/core/shared/item.model';
import { ViewMode } from '@dspace/core/shared/view-mode.model';
import { Context } from '@dspace/core/shared/context.model';
import { AsyncPipe } from '@angular/common';
import { MiradorViewerComponent } from 'src/app/item-page/mirador-viewer/mirador-viewer.component';
import { ThemedResultsBackButtonComponent } from "src/app/shared/results-back-button/themed-results-back-button.component";
import { UsageReport } from '@dspace/core/statistics/models/usage-report.model';

import { KaruItemViewComponent } from '../../karu-item-view/karu-item-view.component';

@listableObjectComponent(Item, ViewMode.StandalonePage, Context.Any, 'kubuni')
@Component({
  selector: 'ds-newspaper-article',
  standalone: true,
  imports: [
    AsyncPipe,
    KaruItemViewComponent,
    MiradorViewerComponent,
    ThemedResultsBackButtonComponent,
  ],
  templateUrl: './newspaper-article.component.html',
  styleUrl: './newspaper-article.component.scss'
})
export class NewspaperArticleComponent extends BaseComponent {
  usageReport: UsageReport[] | null;
  reportsLoaded = false;
  
    onReportLoaded(reportData: UsageReport[]) {
      this.usageReport = reportData;
      this.reportsLoaded = true;
    }

}
