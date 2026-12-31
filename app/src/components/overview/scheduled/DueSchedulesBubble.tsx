import React, { useEffect } from "react";
import { styled, Typography } from "@mui/material";
import { useDueSchedules } from "./useDueSchedules";
import {
  HighlightColor,
  highlightColors,
} from "../../../theming/highlightColors";
import { ISearchResultEntity } from "../../../serverApi/ISearchResultEntity";
import { IJournal } from "../../../serverApi/IJournal";
import { SearchResultItemRows } from "../../common/itemRows/SearchResultItemRows";
import { Properties } from "../../common/Properties";
import { useAppContext } from "../../../AppContext";
import { getScheduleProperty } from "./scheduleUtils";
import { BubblePreview } from "../../common/BubblePreview";
import { setAppBadge } from "../../../pwa/appBadge";
import { closeOutdatedNotifications } from "../../../pwa/closeOutdatedNotifications";

const maxPreviewItems = 10;

const labels: Record<HighlightColor, string> = {
  red: "overdue",
  yellow: "due today",
  green: "due soon",
};

export const DueSchedulesBubble: React.FC = () => {
  const { user } = useAppContext();
  const {
    items,
    mostCritical,
    journals,
    dueCount,
    isLoaded,
    scheduled,
    loadedAt,
  } = useDueSchedules();

  useEffect(() => {
    // Until it is known what is due, the badge of last time is the best guess.
    if (isLoaded) {
      setAppBadge(dueCount);
    }
  }, [dueCount, isLoaded]);

  useEffect(() => {
    if (isLoaded && user.id) {
      void closeOutdatedNotifications(scheduled, user.id, loadedAt);
    }
  }, [scheduled, user.id, loadedAt, isLoaded]);

  if (!mostCritical) {
    return null;
  }

  const { color, count } = mostCritical;

  return (
    <BubblePreview
      to="/scheduled"
      ariaLabel={`${count} ${labels[color]}`}
      renderPreview={(close) => (
        <Preview items={items} journals={journals} close={close} />
      )}
    >
      {/* the colors are set on an inner element, as the global link styles would override them */}
      <Count
        sx={{
          backgroundColor: highlightColors[color].background,
          color: highlightColors[color].text,
        }}
      >
        <Typography component="span">{count}</Typography>
      </Count>
    </BubblePreview>
  );
};

const Preview: React.FC<{
  items: ISearchResultEntity[];
  journals: IJournal[];
  close: () => void;
}> = ({ items, journals, close }) => {
  const { user } = useAppContext();
  const hiddenCount = items.length - maxPreviewItems;

  return (
    <>
      <SearchResultItemRows
        entities={items.slice(0, maxPreviewItems)}
        journals={journals}
        onClick={close}
        renderBelow={(entity) => (
          <ScheduleDate>
            <Properties
              properties={[
                { ...getScheduleProperty(entity, user.id ?? ""), label: null },
              ]}
            />
          </ScheduleDate>
        )}
      />
      {hiddenCount > 0 ? <MoreItems>+{hiddenCount} more</MoreItems> : null}
    </>
  );
};

const Count = styled("span")`
  display: block;
  min-width: 28px;
  padding: 2px 8px;
  border-radius: 45px;
  border: 2px solid ${({ theme }) => theme.palette.common.white};
  box-shadow: ${({ theme }) => theme.shadows[3]};
  text-align: center;
`;

// same size as the journal name next to the title
const ScheduleDate = styled("span")`
  display: flex;
  padding: 2px 0 6px;
  font-size: smaller;

  .MuiTypography-root {
    font-size: inherit;
  }
`;

const MoreItems = styled(Typography)`
  padding: 4px 8px;
  color: ${({ theme }) => theme.palette.text.secondary};
  font-style: italic;
`;
