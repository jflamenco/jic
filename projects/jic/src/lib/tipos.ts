/* eslint-disable @typescript-eslint/no-namespace, @typescript-eslint/no-explicit-any -- los mismos espacios de nombres
   de devextreme-angular (`DxDataGridTypes.RowClickEvent`…), para que una pantalla migre cambiando sólo el import. */
import type { ButtonClickEvent } from './button/button';
import type * as S from './scheduler/scheduler';
import type {
  DataGridCellClickEvent,
  DataGridCellPreparedEvent,
  DataGridContextMenuPreparingEvent,
  DataGridEditorPreparingEvent,
  DataGridExportingEvent,
  DataGridFocusedRowChangedEvent,
  DataGridRowClickEvent,
  DataGridRowPreparedEvent,
  DataGridSelectionChangedEvent,
} from './data-grid/data-grid';
import type * as E from './data-grid/edicion';
import type { DropDownItemClickEvent } from './drop-down-button/drop-down-button';
import type { ListItemEvent } from './list/list';
import type { ValueChangedEvent as CambioDeValor } from './nucleo/editor';
import type { TreeViewItemEvent } from './tree-view/tree-view';

export namespace JicDataGridTypes {
  export type RowClickEvent = DataGridRowClickEvent;
  export type CellClickEvent = DataGridCellClickEvent;
  export type CellPreparedEvent = DataGridCellPreparedEvent;
  export type RowPreparedEvent = DataGridRowPreparedEvent;
  export type SelectionChangedEvent = DataGridSelectionChangedEvent;
  export type FocusedRowChangedEvent = DataGridFocusedRowChangedEvent;
  export type ExportingEvent = DataGridExportingEvent;
  export type EditorPreparingEvent = DataGridEditorPreparingEvent;
  export type ContextMenuPreparingEvent = DataGridContextMenuPreparingEvent;
  export type InitNewRowEvent = E.InitNewRowEvent;
  export type RowInsertingEvent = E.RowInsertingEvent;
  export type RowInsertedEvent = E.RowInsertedEvent;
  export type RowUpdatingEvent = E.RowUpdatingEvent;
  export type RowUpdatedEvent = E.RowUpdatedEvent;
  export type RowRemovingEvent = E.RowRemovingEvent;
  export type RowRemovedEvent = E.RowRemovedEvent;
  export type SavingEvent = E.SavingEvent;
  export type SavedEvent = E.SavedEvent;
}

export namespace JicButtonTypes {
  export type ClickEvent = ButtonClickEvent;
}

export namespace JicListTypes {
  export type ItemClickEvent = ListItemEvent<any>;
}

export namespace JicTreeViewTypes {
  export type ItemClickEvent = TreeViewItemEvent;
}

export namespace JicDropDownButtonTypes {
  export type ItemClickEvent = DropDownItemClickEvent<any>;
  export interface SelectionChangedEvent {
    item: any;
    previousItem: any;
  }
}

export namespace JicCalendarTypes {
  export type ValueChangedEvent = CambioDeValor<any>;
}

export namespace JicSchedulerTypes {
  export type ViewType = S.SchedulerViewType;
  export type OptionChangedEvent = S.SchedulerOptionChangedEvent;
  export type AppointmentClickEvent = S.SchedulerAppointmentClickEvent;
  export type AppointmentTooltipShowingEvent = S.SchedulerTooltipShowingEvent;
  export type CellClickEvent = S.SchedulerCellClickEvent;
  export type AppointmentFormOpeningEvent = S.SchedulerFormOpeningEvent;
  export type AppointmentAddingEvent = S.SchedulerCancelableEvent;
  export type AppointmentAddedEvent = S.SchedulerAppointmentEvent;
  export type AppointmentUpdatingEvent = S.SchedulerUpdatingEvent;
  export type AppointmentUpdatedEvent = S.SchedulerAppointmentEvent;
  export type AppointmentDeletingEvent = S.SchedulerCancelableEvent;
  export type AppointmentDeletedEvent = S.SchedulerAppointmentEvent;
}
