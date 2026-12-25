import React, { createContext, useContext } from "react";
import { JournalType } from "../../../serverApi/JournalType";
import { ActionOrSeparator } from "../../common/actions/actionSeparator";
import { IPageTab } from "../tabs/IPageTab";

export enum FilterMode {
  None = 0,
  Text = 1 << 0,
  JournalType = 1 << 1,
  All = Text | JournalType,
}

interface IPageContext {
  documentTitle: string;
  setDocumentTitle: (documentTitle: string) => void;
  title: React.ReactNode;
  setTitle: (title: React.ReactNode) => void;
  subTitle: React.ReactNode;
  setSubTitle: (subTitle: React.ReactNode) => void;
  pageActions: ActionOrSeparator[];
  setPageActions: (actions: ActionOrSeparator[]) => void;
  pageActionRoutes: React.ReactElement | null;
  setPageActionRoutes: (el: React.ReactElement | null) => void;
  hideActions: boolean;
  setHideActions: (value: boolean) => void;
  // consider moving below props to a SearchContext
  filterMode: FilterMode;
  setFilterMode: (value: FilterMode) => void;
  showFilters: boolean;
  setShowFilters: (value: boolean) => void;
  searchText: string;
  setSearchText: (searchText: string) => void;
  journalTypes: JournalType[];
  setJournalTypes: (journalTypes: JournalType[]) => void;
  tabs: IPageTab[];
  setTabs: (tabs: IPageTab[]) => void;
}

export const PageContext = createContext<IPageContext>({
  documentTitle: null!,
  setDocumentTitle: null!,
  title: null!,
  setTitle: null!,
  subTitle: null!,
  setSubTitle: null!,
  pageActions: null!,
  setPageActions: null!,
  pageActionRoutes: null!,
  setPageActionRoutes: null!,
  hideActions: null!,
  setHideActions: null!,
  filterMode: null!,
  setFilterMode: null!,
  showFilters: null!,
  setShowFilters: null!,
  searchText: null!,
  setSearchText: null!,
  journalTypes: null!,
  setJournalTypes: null!,
  tabs: null!,
  setTabs: null!,
});

export const usePageContext = () => {
  return useContext(PageContext);
};
