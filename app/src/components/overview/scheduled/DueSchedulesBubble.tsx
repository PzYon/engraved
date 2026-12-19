import React from "react";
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

const maxPreviewItems = 10;

export const DueSchedulesBubble: React.FC = () => {
  const { overdue, dueToday, journals } = useDueSchedules();

  if (!overdue.length && !dueToday.length) {
    return null;
  }

  return (
    <Host>
      {overdue.length ? (
        <DueSchedulesCount
          color="red"
          label="overdue"
          items={overdue}
          journals={journals}
        />
      ) : null}
      {dueToday.length ? (
        <DueSchedulesCount
          color="yellow"
          label="due today"
          items={dueToday}
          journals={journals}
        />
      ) : null}
    </Host>
  );
};

const DueSchedulesCount: React.FC<{
  color: HighlightColor;
  label: string;
  items: ISearchResultEntity[];
  journals: IJournal[];
}> = ({ color, label, items, journals }) => (
  <BubblePreview
    to="/scheduled"
    ariaLabel={`${items.length} ${label}`}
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
      <Typography component="span">{items.length}</Typography>
    </Count>
  </BubblePreview>
);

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

const Host = styled("div")`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
`;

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
