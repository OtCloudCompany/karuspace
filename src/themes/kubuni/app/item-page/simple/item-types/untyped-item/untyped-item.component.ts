import { AsyncPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
} from '@angular/core';
import { UsageReport } from 'src/app/core/statistics/models/usage-report.model';

import { Context } from '../../../../../../../app/core/shared/context.model';
import { Item } from '../../../../../../../app/core/shared/item.model';
import { ViewMode } from '../../../../../../../app/core/shared/view-mode.model';
import { MiradorViewerComponent } from '../../../../../../../app/item-page/mirador-viewer/mirador-viewer.component';
import { UntypedItemComponent as BaseComponent } from '../../../../../../../app/item-page/simple/item-types/untyped-item/untyped-item.component';
import { listableObjectComponent } from '../../../../../../../app/shared/object-collection/shared/listable-object/listable-object.decorator';
import { ThemedResultsBackButtonComponent } from '../../../../../../../app/shared/results-back-button/themed-results-back-button.component';

import { KaruItemViewComponent } from '../../karu-item-view/karu-item-view.component';

@listableObjectComponent(Item, ViewMode.StandalonePage, Context.Any, 'kubuni')
@Component({
  selector: 'ds-untyped-item',
  styleUrls: [
    '../../../../../../../app/item-page/simple/item-types/untyped-item/untyped-item.component.scss',
  ],
  templateUrl: './untyped-item.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    AsyncPipe,
    KaruItemViewComponent,
    MiradorViewerComponent,
    ThemedResultsBackButtonComponent,
  ],
})
export class UntypedItemComponent extends BaseComponent {
  usageReport: UsageReport[] | null;
  reportsLoaded = false;

  onReportLoaded(reportData: UsageReport[]) {
    this.usageReport = reportData;
    this.reportsLoaded = true;
  }
}
