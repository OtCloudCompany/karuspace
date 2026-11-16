import { AsyncPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
} from '@angular/core';
import { Context } from 'src/app/core/shared/context.model';
import { ViewMode } from 'src/app/core/shared/view-mode.model';
import { UsageReport } from 'src/app/core/statistics/models/usage-report.model';
import { MiradorViewerComponent } from 'src/app/item-page/mirador-viewer/mirador-viewer.component';
import { PublicationComponent as BaseComponent } from 'src/app/item-page/simple/item-types/publication/publication.component';
import { listableObjectComponent } from 'src/app/shared/object-collection/shared/listable-object/listable-object.decorator';
import { ThemedResultsBackButtonComponent } from 'src/app/shared/results-back-button/themed-results-back-button.component';

import { KaruItemViewComponent } from '../../karu-item-view/karu-item-view.component';

@listableObjectComponent('Thesis', ViewMode.StandalonePage, Context.Any, 'kubuni')
@Component({
  selector: 'ds-thesis',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    AsyncPipe,
    KaruItemViewComponent,
    MiradorViewerComponent,
    ThemedResultsBackButtonComponent,
  ],
  templateUrl: './thesis.component.html',
  styleUrl: './thesis.component.scss',
})
export class ThesisComponent extends BaseComponent {
  usageReport: UsageReport[] | null;
  reportsLoaded = false;
  onReportLoaded(reportData: UsageReport[]) {
    this.usageReport = reportData;
    this.reportsLoaded = true;
  }

}
