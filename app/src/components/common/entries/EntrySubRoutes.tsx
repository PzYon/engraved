import { EditScheduleAction } from "../../details/edit/EditScheduleAction";
import { MoveScrapAction } from "../../details/scraps/MoveScrapAction";
import { IScrapEntry } from "../../../serverApi/IScrapEntry";
import { IEntry } from "../../../serverApi/IEntry";
import React from "react";
import { UpsertEntryAction } from "../../details/add/UpsertEntryAction";
import { DeleteEntryAction } from "../../details/edit/DeleteEntryAction";
import { RelatedItemsAction } from "../../details/related/RelatedItemsAction";
import { isInlineAction, useOpenActionKey } from "../actions/searchParamHooks";
import { NavigationActionContainer } from "../actions/NavigationActionContainer";
import { FloatingActionContainer } from "../actions/FloatingActionContainer";

export const EntrySubRoutes: React.FC<{
  entry: IEntry;
  render?: (child: React.ReactElement) => React.ReactElement;
}> = ({ entry, render }) => {
  const openActionKey = useOpenActionKey(entry.id);

  if (!openActionKey) {
    return null;
  }

  const child = getChild();
  if (!child) return null;

  function getChild() {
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
          <NavigationActionContainer>
            <UpsertEntryAction entry={entry} />
          </NavigationActionContainer>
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
  }

  // a floating panel takes no space, so there is nothing to make room for
  return render && isInlineAction(openActionKey) ? render(child) : child;
};
