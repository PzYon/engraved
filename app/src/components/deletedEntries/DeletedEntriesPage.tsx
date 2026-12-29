import React from "react";
import { Typography } from "@mui/material";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import DeleteSweepOutlined from "@mui/icons-material/DeleteSweepOutlined";
import { Page } from "../layout/pages/Page";
import { PageTitle } from "../layout/pages/PageTitle";
import { PageSection } from "../layout/pages/PageSection";
import { Icon } from "../common/Icon";
import { IconStyle } from "../common/IconStyle";
import { GenericEmptyPlaceholder } from "../common/search/GenericEmptyPlaceholder";
import { DeleteButtons } from "../common/DeleteButtons";
import { useDialogContext } from "../layout/dialogs/DialogContext";
import { translations } from "../../i18n/translations";
import { useDeletedEntriesQuery } from "../../serverApi/reactQuery/queries/useDeletedEntriesQuery";
import { useRemoveDeletedEntriesMutation } from "../../serverApi/reactQuery/mutations/useRemoveDeletedEntriesMutation";
import { DeletedEntry } from "./DeletedEntry";

export const DeletedEntriesPage: React.FC = () => {
  const { renderDialog } = useDialogContext();
  const deletedEntries = useDeletedEntriesQuery();
  const { mutate: remove } = useRemoveDeletedEntriesMutation();

  return (
    <Page
      documentTitle={translations.deletedItems_title}
      title={
        <PageTitle
          title={translations.deletedItems_title}
          icon={
            <Icon style={IconStyle.Large}>
              <DeleteOutlined />
            </Icon>
          }
        />
      }
      actions={
        deletedEntries?.length
          ? [
              {
                key: "delete-all",
                label: "Delete all",
                icon: <DeleteSweepOutlined fontSize="small" />,
                onClick: () =>
                  confirm(
                    "Do you really want to permanently delete all items?",
                    () => remove({}),
                  ),
              },
            ]
          : []
      }
      tabs={[]}
    >
      {deletedEntries?.length === 0 ? (
        <GenericEmptyPlaceholder
          icon={DeleteOutlined}
          message="Nothing here..."
        />
      ) : null}

      {deletedEntries?.map((deletedEntry) => (
        <PageSection key={deletedEntry.id} testId="deleted-entry">
          <DeletedEntry
            deletedEntry={deletedEntry}
            onDelete={() =>
              confirm(
                "Do you really want to permanently delete this item?",
                () => remove({ id: deletedEntry.id }),
              )
            }
          />
        </PageSection>
      ))}
    </Page>
  );

  function confirm(question: string, onConfirmed: () => void) {
    renderDialog({
      title: "Are you sure?",
      render: (closeDialog) => (
        <>
          <Typography>{question}</Typography>
          <DeleteButtons
            entityType="entry"
            onCancel={closeDialog}
            onDelete={() => {
              onConfirmed();
              closeDialog();
            }}
          />
        </>
      ),
    });
  }
};
