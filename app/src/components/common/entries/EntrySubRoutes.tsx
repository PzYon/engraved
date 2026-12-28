import { EditScheduleAction } from "../../details/edit/EditScheduleAction";
import { MoveScrapAction } from "../../details/scraps/MoveScrapAction";
import { IScrapEntry } from "../../../serverApi/IScrapEntry";
import { IEntry } from "../../../serverApi/IEntry";
import React from "react";
import { UpsertEntryAction } from "../../details/add/UpsertEntryAction";
import { DeleteEntryAction } from "../../details/edit/DeleteEntryAction";
import { RelatedItemsAction } from "../../details/related/RelatedItemsAction";
import { useOpenActionKey } from "../actions/searchParamHooks";
import { FloatingActionContainer } from "../actions/FloatingActionContainer";

export const EntrySubRoutes: React.FC<{
  entry: IEntry;
}> = ({ entry }) => {
  const openActionKey = useOpenActionKey(entry.id);

  switch (openActionKey) {
    case "delete":
      return (
        <FloatingActionContainer label="Delete entry">
          <DeleteEntryAction entry={entry} />
        </FloatingActionContainer>
      );

    case "schedule":
      return (
        <FloatingActionContainer label="Edit schedule">
          <EditScheduleAction entry={entry} />
        </FloatingActionContainer>
      );

    case "move":
      return (
        <FloatingActionContainer label="Move to another journal">
          <MoveScrapAction entry={entry as IScrapEntry} />
        </FloatingActionContainer>
      );

    case "edit":
      return (
        <FloatingActionContainer label="Edit entry">
          <UpsertEntryAction entry={entry} />
        </FloatingActionContainer>
      );

    case "related":
      return (
        <FloatingActionContainer label="Related items">
          <RelatedItemsAction entityId={entry.id ?? ""} entityType="Entry" />
        </FloatingActionContainer>
      );

    default:
      return null;
  }
};
