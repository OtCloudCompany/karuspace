import { Component } from '@angular/core';
import { Context } from 'src/app/core/shared/context.model';
import { ViewMode } from 'src/app/core/shared/view-mode.model';
import { listableObjectComponent } from 'src/app/shared/object-collection/shared/listable-object/listable-object.decorator';

import { PublicationComponent as BaseComponent } from 'src/app/item-page/simple/item-types/publication/publication.component';
import { UsageReport } from 'src/app/core/statistics/models/usage-report.model';
import { ThemedResultsBackButtonComponent } from "src/app/shared/results-back-button/themed-results-back-button.component";
import { MiradorViewerComponent } from "src/app/item-page/mirador-viewer/mirador-viewer.component";
import { AsyncPipe } from '@angular/common';

import { KaruItemViewComponent } from '../../karu-item-view/karu-item-view.component';

@listableObjectComponent('Newsletter', ViewMode.StandalonePage, Context.Any, 'kubuni')
@Component({
  selector: 'ds-newsletter',
  standalone: true,
  imports: [
    AsyncPipe,
    KaruItemViewComponent,
    MiradorViewerComponent,
    ThemedResultsBackButtonComponent,
  ],
  templateUrl: './newsletter.component.html',
  styleUrl: './newsletter.component.scss'
})
export class NewsletterComponent extends BaseComponent{
  usageReport: UsageReport[] | null;
    reportsLoaded = false;
    onReportLoaded(reportData: UsageReport[]) {
      this.usageReport = reportData;
      this.reportsLoaded = true;
    }
}
