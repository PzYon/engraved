import { IDateConditions } from "../../components/details/JournalContext";
import { JournalType } from "../JournalType";

const journals = "journals";
const search = "search";
const file = "file";
const appVersion = "app-version";

// What is not worth keeping across a reload: a search adds an entry for every
// text ever typed, the URL of a file expires within the hour, and whether
// there is a new version is asked again at every start anyway.
const shortLivedKeys = [search, file, appVersion];

export const queryKeysFactory = {
  prefixes: {
    // Everything about journals: the lists, each journal and its entries.
    journals: () => [journals],
    // The lists of journals only, whatever they are filtered by.
    journalLists: () => [journals, "all"],
    entities: () => [search, "entities"],
  },

  isWorthPersisting(queryKey: readonly unknown[]) {
    return !shortLivedKeys.includes(queryKey[0] as string);
  },

  entry(entryId: string) {
    return ["entry", entryId];
  },

  // Not nested under the entry holding the file: the same file can be placed in more than one scrap,
  // and a key per file lets those share one cached URL.
  fileUrl(fileId: string) {
    return [file, fileId, "url"];
  },

  journals(
    searchText?: string,
    journalTypes?: JournalType[],
    favoritesOnly?: boolean,
    journalIds?: string[],
  ) {
    return [
      journals,
      "all",
      searchText ?? "",
      journalTypes?.join() ?? "",
      favoritesOnly ?? false,
      journalIds?.join() ?? "",
    ];
  },

  journal(journalId: string | undefined) {
    return [journals, journalId ?? ""];
  },

  addJournal() {
    return [journals, "add"];
  },

  editJournal(journalId: string) {
    return [journals, journalId, "edit"];
  },

  deleteJournal(journalId: string) {
    return [journals, journalId, "delete"];
  },

  // Matches every list of a journal's entries, whatever it is filtered by.
  allJournalEntries(journalId: string) {
    return [journals, journalId, "entries"];
  },

  journalEntries(
    journalId: string,
    dateConditions?: IDateConditions,
    attributeValues?: Record<string, string[]>,
    searchText?: string,
  ) {
    return [
      journals,
      journalId,
      "entries",
      searchText ?? "",
      { filters: { dateConditions: dateConditions, attributeValues } },
    ];
  },

  activeEntry(journalId: string) {
    return [journals, journalId, "active-entry"];
  },

  updateEntries(journalId: string, entryId: string) {
    return [journals, journalId, "entry", "update", entryId];
  },

  deleteEntry(journalId: string, entryId: string) {
    return [journals, journalId, "entry", "delete", entryId];
  },

  moveEntry(entryId: string, journalId: string) {
    return [journals, journalId, entryId];
  },

  entries(searchText?: string, journalTypes?: JournalType[]) {
    return [journals, "entries", searchText ?? "", journalTypes?.join() ?? ""];
  },

  relatedEntities(entityId: string, entityType: "Journal" | "Entry") {
    return [search, "related", entityType, entityId];
  },

  entities(
    searchText = "",
    scheduledOnly = false,
    onlyEntriesOfTypes: JournalType[] = [],
    executeWithoutConditions = false,
    onlyConsiderTitle = false,
  ) {
    return [
      search,
      "entities",
      searchText,
      scheduledOnly,
      onlyEntriesOfTypes?.join(","),
      executeWithoutConditions,
      onlyConsiderTitle,
    ];
  },

  systemInfo() {
    return ["system-info"];
  },

  adminUsers() {
    return ["admin", "users"];
  },

  deleteAdminUser(userId: string) {
    return ["admin", "users", userId, "delete"];
  },

  appVersion() {
    return [appVersion];
  },

  modifyUser() {
    return ["user"];
  },

  scratchpad() {
    return ["scratchpad"];
  },
};
