import React from "react";
import { Typography } from "@mui/material";
import { useRelatedEntitiesQuery } from "../../../serverApi/reactQuery/queries/useRelatedEntitiesQuery";
import { SearchResultItemRows } from "../../common/itemRows/SearchResultItemRows";

export const RelatedItemsAction: React.FC<{
  entityId: string;
  entityType: "Journal" | "Entry";
}> = ({ entityId, entityType }) => {
  const { data: result, isFetching } = useRelatedEntitiesQuery(
    entityId,
    entityType,
  );

  if (!result) {
    return isFetching ? (
      <Typography>Looking for related items...</Typography>
    ) : null;
  }

  if (!result.entities?.length) {
    return <Typography>No related items found.</Typography>;
  }

  return (
    <div>
      <SearchResultItemRows
        entities={result.entities}
        journals={result.journals}
      />
    </div>
  );
};
