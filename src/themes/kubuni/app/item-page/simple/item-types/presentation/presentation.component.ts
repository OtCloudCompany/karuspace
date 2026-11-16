import { AsyncPipe } from '@angular/common';
import { Component } from '@angular/core';
import { Context } from 'src/app/core/shared/context.model';
import { ViewMode } from 'src/app/core/shared/view-mode.model';
import { UsageReport } from 'src/app/core/statistics/models/usage-report.model';
import { MiradorViewerComponent } from 'src/app/item-page/mirador-viewer/mirador-viewer.component';
import { listableObjectComponent } from 'src/app/shared/object-collection/shared/listable-object/listable-object.decorator';
import { ThemedResultsBackButtonComponent } from 'src/app/shared/results-back-button/themed-results-back-button.component';

import {UntypedItemComponent as BaseComponent } from 'src/app/item-page/simple/item-types/untyped-item/untyped-item.component';

import { KaruItemViewComponent } from '../../karu-item-view/karu-item-view.component';

@listableObjectComponent('Presentation', ViewMode.StandalonePage, Context.Any, 'kubuni')
@Component({
  selector: 'ds-presentation',
  standalone: true,
  imports: [
    AsyncPipe,
    KaruItemViewComponent,
    MiradorViewerComponent,
    ThemedResultsBackButtonComponent,
  ],
  templateUrl: './presentation.component.html',
  styleUrl: './presentation.component.scss',
})
export class PresentationComponent extends BaseComponent {
  usageReport: UsageReport[] | null;
  reportsLoaded = false;
  onReportLoaded(reportData: UsageReport[]) {
    this.usageReport = reportData;
    this.reportsLoaded = true;
  }
}
