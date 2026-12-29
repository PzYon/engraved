import React from "react";
import { Checkbox, styled } from "@mui/material";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import { IDeletedEntry } from "../../serverApi/IDeletedEntry";
import { ScrapType } from "../../serverApi/IScrapEntry";
import { replaceFileImagesWithPlaceholder } from "../../fileStorage/fileReferences";
import { DateFormat } from "../common/dateTypes";
import { FormatDate } from "../common/FormatDate";
import { IScrapListItem } from "../details/scraps/list/IScrapListItem";
import { Markdown } from "../details/scraps/markdown/Markdown";
import { ListItemFooterRow } from "../overview/ListItemFooterRow";
import { ReadonlyTitle } from "../overview/ReadonlyTitle";

export const DeletedEntry: React.FC<{
  deletedEntry: IDeletedEntry;
  onDelete: () => void;
}> = ({ deletedEntry, onDelete }) => {
  const { entry, journalName, deletedOn } = deletedEntry;

  return (
    <>
      {entry.title ? (
        <ReadonlyTitle
          hasFocus={true}
          title={<Markdown value={entry.title} useBasic={true} />}
        />
      ) : null}

      {entry.scrapType === ScrapType.List ? (
        <ReadonlyList items={JSON.parse(entry.notes || "[]")} />
      ) : (
        <Markdown value={replaceFileImagesWithPlaceholder(entry.notes ?? "")} />
      )}

      <ListItemFooterRow
        hasFocus={true}
        properties={[
          { key: "journal", label: "Journal", node: () => journalName },
          {
            key: "date",
            label: "Date",
            node: () => (
              <FormatDate
                value={entry.dateTime}
                dateFormat={DateFormat.dateOnly}
              />
            ),
          },
          {
            key: "deleted-on",
            label: "Deleted",
            node: () => <FormatDate value={deletedOn} />,
          },
        ]}
        actions={[
          {
            key: "delete",
            label: "Delete permanently",
            icon: <DeleteOutlined fontSize="small" />,
            onClick: onDelete,
          },
        ]}
      />
    </>
  );
};

const ReadonlyList: React.FC<{ items: IScrapListItem[] }> = ({ items }) => (
  <List>
    {items.map((item, index) => (
      <ListItem key={index} style={{ paddingLeft: (item.depth ?? 0) * 20 }}>
        <Checkbox
          checked={item.isCompleted ?? false}
          disabled={true}
          sx={{ p: "5px 5px 5px 0" }}
        />
        <Label
          style={{
            textDecoration: item.isCompleted ? "line-through" : undefined,
          }}
        >
          <Markdown value={item.label} useBasic={true} />
        </Label>
      </ListItem>
    ))}
  </List>
);

const List = styled("ul")`
  list-style-type: none;
  margin: 0;
  padding: 0;
`;

const ListItem = styled("li")`
  display: flex;
  align-items: start;
`;

const Label = styled("div")`
  padding-top: 8px;
  word-break: break-word;
`;
