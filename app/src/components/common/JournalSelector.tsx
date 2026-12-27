import React, { useEffect, useMemo, useRef, useState } from "react";
import { IJournal } from "../../serverApi/IJournal";
import { useJournalsQuery } from "../../serverApi/reactQuery/queries/useJournalsQuery";
import { JournalType } from "../../serverApi/JournalType";
import { Autocomplete, TextField } from "@mui/material";
import { JournalMenuItem } from "../JournalMenuItem";
import { StorageWrapper } from "../../util/StorageWrapper";
import { useAppContext } from "../../AppContext";
import Box from "@mui/material/Box";

const storage = new StorageWrapper(window.localStorage);

export const JournalSelector: React.FC<{
  onChange: (journal: IJournal) => void;
  filterJournals: (journals: IJournal[]) => IJournal[];
  storageKey: string;
  label?: string;
}> = ({ onChange, filterJournals, label, storageKey: identifier }) => {
  const storageKey = `engraved::last-selected-journal::${identifier}`;

  const { user } = useAppContext();

  const journals = useJournalsQuery({ journalTypes: [JournalType.Scraps] });

  const [selectedJournalId, setSelectedJournalId] = useState<string>(
    () =>
      storage.getValue<string>(storageKey) ??
      user.favoriteJournalIds?.[0] ??
      "",
  );

  const selectedJournal = useMemo(
    () =>
      journals && selectedJournalId
        ? (journals.find((j) => j.id === selectedJournalId) ?? journals[0])
        : null,
    [journals, selectedJournalId],
  );

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    if (selectedJournal) {
      onChangeRef.current(selectedJournal);
    }
  }, [selectedJournal]);

  if (!journals?.length) {
    return null;
  }

  return (
    <Autocomplete
      autoFocus={true}
      value={selectedJournal}
      options={filterJournals(journals)}
      onChange={async (_, selectedOption) => {
        if (!selectedOption) return;
        onChange(selectedOption);
        setSelectedJournalId(selectedOption.id ?? "");
        storage.setValue(storageKey, selectedOption.id ?? "");
      }}
      renderInput={(params) => (
        <TextField {...params} label={label ?? "Journals"} />
      )}
      getOptionLabel={(option) => option.name ?? ""}
      renderOption={(props, option) => (
        <Box {...props} key={option.id} component={"li"}>
          <JournalMenuItem journal={option} />
        </Box>
      )}
      filterOptions={(currenOptions, state) => {
        return currenOptions.filter(
          (j) =>
            (j.name
              ?.toLowerCase()
              .indexOf(state.inputValue?.toLowerCase() ?? "") ?? -1) > -1,
        );
      }}
      selectOnFocus
      clearOnBlur
      handleHomeEndKeys
    />
  );
};
