import React from "react";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import { styled } from "@mui/material";
import { useMatchRoute } from "@tanstack/react-router";
import { BubblePreview } from "../../common/BubblePreview";
import { SearchResultItemRows } from "../../common/itemRows/SearchResultItemRows";
import { useRecentlyViewedJournals } from "./useRecentlyViewedJournals";

const maxPreviewItems = 20;

export const RecentlyViewedBubble: React.FC = () => {
  const matchRoute = useMatchRoute();
  const currentJournalRoute = matchRoute({
    to: "/journals/details/$journalId",
    fuzzy: true,
  });
  const currentJournalId = currentJournalRoute
    ? currentJournalRoute.journalId
    : undefined;

  const { journals } = useRecentlyViewedJournals();
  const viewedJournals = journals
    .filter((j) => j.id !== currentJournalId)
    .slice(0, maxPreviewItems);

  if (!viewedJournals.length) {
    return null;
  }

  return (
    // the go-to page lists all recently viewed journals when nothing is searched
    <BubblePreview
      to="/go-to"
      ariaLabel="Recently viewed journals"
      hotkey="alt+b"
      renderPreview={(close) => (
        <SearchResultItemRows
          entities={viewedJournals.map((journal) => ({
            entityType: "Journal",
            entity: journal,
          }))}
          journals={[]}
          onClick={close}
        />
      )}
    >
      {/* the colors are set on an inner element, as the global link styles would override them */}
      <Bubble>
        <HistoryOutlined fontSize="large" />
      </Bubble>
    </BubblePreview>
  );
};

const Bubble = styled("span")`
  display: flex;
  padding: 2px;
  border-radius: 100%;
  border: 2px solid ${({ theme }) => theme.palette.common.white};
  box-shadow: ${({ theme }) => theme.shadows[3]};
  background-color: ${({ theme }) => theme.palette.primary.main};
  color: ${({ theme }) => theme.palette.common.white};
`;
