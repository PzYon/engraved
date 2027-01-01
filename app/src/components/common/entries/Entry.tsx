import React from "react";
import { IEntry } from "../../../serverApi/IEntry";
import { Link } from "@tanstack/react-router";
import { getScheduleProperty } from "../../overview/scheduled/scheduleUtils";
import { IAction } from "../actions/IAction";
import { ListItemFooterRow } from "../../overview/ListItemFooterRow";
import { IconStyle } from "../IconStyle";
import { FormatDate } from "../FormatDate";
import { useAppContext } from "../../../AppContext";
import { IPropertyDefinition } from "../IPropertyDefinition";
import { IJournal } from "../../../serverApi/IJournal";
import { JournalIcon } from "../../overview/journals/JournalIcon";
import { JournalType } from "../../../serverApi/JournalType";
import { EntryPropsRenderStyle } from "./EntryPropsRenderStyle";

export const Entry: React.FC<{
  journal: IJournal;
  entry: IEntry;
  children: React.ReactNode;
  actions: IAction[];
  visibleActionKeys?: string[];
  propsRenderStyle: EntryPropsRenderStyle;
  hasFocus: boolean;
  giveFocus?: () => void;
  propertyOverrides?: IPropertyDefinition[];
  noCompactFooter?: boolean;
  isEditMode?: boolean;
}> = ({
  journal,
  entry,
  children,
  actions,
  visibleActionKeys,
  propsRenderStyle,
  hasFocus,
  propertyOverrides,
  noCompactFooter,
  isEditMode,
}) => {
  const { user } = useAppContext();

  return (
    <>
      {children}
      <ListItemFooterRow
        isSticky={isEditMode && journal?.type === JournalType.Scraps}
        hasFocus={hasFocus}
        properties={getEntryProperties(
          journal,
          entry,
          propsRenderStyle,
          user.id ?? "",
          propertyOverrides ?? [],
        )}
        actions={actions}
        visibleActionKeys={visibleActionKeys}
        noCompactFooter={noCompactFooter}
      />
    </>
  );
};

function getEntryProperties(
  journal: IJournal,
  entry: IEntry,
  propsRenderStyle: EntryPropsRenderStyle,
  userId: string,
  propertyOverrides: IPropertyDefinition[],
) {
  const props = [
    {
      key: "journal-type",
      node: () => <JournalIcon journal={journal} iconStyle={IconStyle.Small} />,
      label: "",
      hideWhen: () => propsRenderStyle !== "all",
    },
    {
      key: "journal-name",
      node: () => (
        <Link
          to="/journals/details/$journalId"
          params={{ journalId: journal.id ?? "" }}
        >
          {journal.name}
        </Link>
      ),
      label: "Journal",
      hideWhen: () => propsRenderStyle !== "all",
    },
    {
      key: "date",
      node: () => <FormatDate value={entry.editedOn || entry.dateTime} />,
      label: "Edited",
      hideWhen: () => propsRenderStyle === "none",
    },
    getScheduleProperty(entry, userId),
  ].reduce(
    (
      previousValue: IPropertyDefinition[],
      currentValue: IPropertyDefinition,
    ) => {
      const overrideIndex = propertyOverrides?.findIndex(
        (o) => o.key === currentValue.key,
      );

      previousValue.push(
        overrideIndex > -1 ? propertyOverrides[overrideIndex] : currentValue,
      );

      return previousValue;
    },
    [],
  );

  // add props from overrides that don't exist in initial set
  for (const prop of propertyOverrides ?? []) {
    if (!props.find((p) => p.key === prop.key)) {
      props.push(prop);
    }
  }

  return props;
}
