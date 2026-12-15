import { Component } from '@angular/core';
import { Context } from '@dspace/core/shared/context.model';
import { Item } from '@dspace/core/shared/item.model';
import { ViewMode } from '@dspace/core/shared/view-mode.model';
import { listableObjectComponent } from 'src/app/shared/object-collection/shared/listable-object/listable-object.decorator';
import { AbstractListableElementComponent } from 'src/app/shared/object-collection/shared/object-collection-element/abstract-listable-element.component';

import { ResearcherRecordSearchResultListElementComponent } from './researcher-record-search-result-list-element.component';

/**
 * The same record card for a plain item (used by the profile tabs that list linked items
 * straight from the relationships, before the backend has a search filter for them).
 */
@listableObjectComponent('Patent', ViewMode.ListElement, Context.Any, 'kubuni')
@listableObjectComponent('Membership', ViewMode.ListElement, Context.Any, 'kubuni')
@listableObjectComponent('Project', ViewMode.ListElement, Context.Any, 'kubuni')
@Component({
  selector: 'ds-karu-researcher-record-list-element',
  template: `<ds-karu-researcher-record-search-result-list-element [showLabel]="showLabel" [object]="{ indexableObject: object, hitHighlights: {} }" [linkType]="linkType"></ds-karu-researcher-record-search-result-list-element>`,
  standalone: true,
  imports: [ResearcherRecordSearchResultListElementComponent],
})
export class ResearcherRecordListElementComponent extends AbstractListableElementComponent<Item> {
}
