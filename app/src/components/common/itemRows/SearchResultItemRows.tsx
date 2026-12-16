import React from "react";
import { ISearchResultEntity } from "../../../serverApi/ISearchResultEntity";
import { IEntity } from "../../../serverApi/IEntity";
import { IJournal } from "../../../serverApi/IJournal";
import { IScrapEntry } from "../../../serverApi/IScrapEntry";
import { JournalGoToItemRow } from "./JournalGoToItemRow";
import { ScrapEntryGoToItemRow } from "./ScrapEntryGoToItemRow";

export const SearchResultItemRows: React.FC<{
  entities: ISearchResultEntity[];
  journals: IJournal[];
  onClick?: () => void;
  renderBelow?: (entity: IEntity) => React.ReactNode;
}> = ({ entities, journals, onClick, renderBelow }) => (
  <>
    {entities.map((searchResultEntity) => {
      if (searchResultEntity.entityType === "Journal") {
        const journal = searchResultEntity.entity as IJournal;
        return (
          <JournalGoToItemRow
            key={journal.id}
            journal={journal}
            hasFocus={false}
            onClick={onClick}
            renderBelow={renderBelow ? () => renderBelow(journal) : undefined}
          />
        );
      }

      const entry = searchResultEntity.entity as IScrapEntry;
      return (
        <ScrapEntryGoToItemRow
          key={entry.id}
          scrapEntry={entry}
          journal={journals.find((j) => j.id === entry.parentId)}
          hasFocus={false}
          onClick={onClick}
          renderBelow={renderBelow ? () => renderBelow(entry) : undefined}
        />
      );
    })}
  </>
);
