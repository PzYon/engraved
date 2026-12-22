import { useJournalQuery } from "../../serverApi/reactQuery/queries/useJournalQuery";
import { useJournalEntriesQuery } from "../../serverApi/reactQuery/queries/useJournalEntriesQuery";
import { IDateConditions, JournalContext } from "./JournalContext";
import React, { useMemo, useState } from "react";
import { createDateConditions } from "./filters/createDateConditions";
import { getDateFilter } from "./filters/getDateFilter";

export const JournalContextProvider: React.FC<{
  children: React.ReactNode;
  journalId: string;
  needsEntries: boolean;
}> = ({ children, journalId, needsEntries }) => {
  const [selectedAttributeValues, setSelectedAttributeValues] = useState<{
    [key: string]: string[];
  }>({});

  const [searchText, setSearchText] = useState<string>("");

  const [selectedDateConditions, setDateConditions] = useState<
    IDateConditions | undefined
  >(undefined);

  const journal = useJournalQuery(journalId);

  // Derived while rendering and not set by the page in an effect, so that the
  // first render with the journal already has (or requests) its entries.
  // undefined until the journal and with it its date filter is known, as
  // loading entries before that would fetch all of them for nothing.
  const initialDateConditions = useMemo(
    () =>
      journal && needsEntries
        ? createDateConditions(getDateFilter(journal), new Date())
        : undefined,
    [journal, needsEntries],
  );

  const dateConditions = selectedDateConditions ?? initialDateConditions;

  const entries = useJournalEntriesQuery(
    journalId,
    dateConditions,
    selectedAttributeValues,
    searchText,
  );

  const contextValue = useMemo(() => {
    return {
      entries,
      journal: journal!,
      toggleAttributeValue: (
        attributeKey: string,
        attributeValueKey: string,
      ) => {
        const selectedValues = { ...selectedAttributeValues };

        if (!selectedValues[attributeKey]) {
          selectedValues[attributeKey] = [];
        }

        const index = selectedValues[attributeKey].indexOf(attributeValueKey);
        if (index > -1) {
          selectedValues[attributeKey].splice(index);
        } else {
          selectedValues[attributeKey].push(attributeValueKey);
        }

        setSelectedAttributeValues(selectedValues);
      },
      selectedAttributeValues,
      setSelectedAttributeValues: (
        attributeKey: string,
        attributeValueKeys: string[],
      ) => {
        const selectedValues = { ...selectedAttributeValues };
        selectedValues[attributeKey] = attributeValueKeys;
        setSelectedAttributeValues(selectedValues);
      },
      setDateConditions,
      dateConditions: dateConditions ?? {},
      searchText,
      setSearchText,
    };
  }, [entries, journal, selectedAttributeValues, dateConditions, searchText]);

  return (
    <JournalContext.Provider value={contextValue}>
      {children}
    </JournalContext.Provider>
  );
};
