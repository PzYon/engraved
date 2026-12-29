import { IJournal } from "../../../serverApi/IJournal";
import { DeleteJournalAction } from "../../details/edit/DeleteJournalAction";
import { EditJournalPermissionsAction } from "../../details/edit/EditJournalPermissionsAction";
import React from "react";
import { UpsertEntryAction } from "../../details/add/UpsertEntryAction";
import { EditScheduleAction } from "../../details/edit/EditScheduleAction";
import { useOpenActionKey } from "../../common/actions/searchParamHooks";
import { NavigationActionContainer } from "../../common/actions/NavigationActionContainer";
import { FloatingActionContainer } from "../../common/actions/FloatingActionContainer";
import { JournalType } from "../../../serverApi/JournalType";
import { hasScrapEntries } from "../../../util/journalUtils";
import { RelatedItemsAction } from "../../details/related/RelatedItemsAction";

export const JournalSubRoutes: React.FC<{
  journal: IJournal;
}> = ({ journal }) => {
  const openActionKey = useOpenActionKey(journal.id);

  switch (openActionKey) {
    case "delete":
      return (
        <FloatingActionContainer label="Delete journal">
          <DeleteJournalAction journal={journal} />
        </FloatingActionContainer>
      );

    case "permissions":
      return (
        <FloatingActionContainer label="Permissions">
          <EditJournalPermissionsAction journal={journal} />
        </FloatingActionContainer>
      );

    case "schedule":
      return (
        <FloatingActionContainer label="Edit schedule">
          <EditScheduleAction journal={journal} />
        </FloatingActionContainer>
      );

    case "related":
      return (
        <FloatingActionContainer label="Related items">
          <RelatedItemsAction
            entityId={journal.id ?? ""}
            entityType="Journal"
          />
        </FloatingActionContainer>
      );

    case "add-entry":
      return hasScrapEntries(journal.type) ? (
        <NavigationActionContainer>
          <UpsertEntryAction journal={journal} />
        </NavigationActionContainer>
      ) : (
        <FloatingActionContainer
          label={journal.type === JournalType.Timer ? "Timer" : "Add entry"}
        >
          <UpsertEntryAction journal={journal} />
        </FloatingActionContainer>
      );

    default:
      return null;
  }
};
