import React, { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ClickAwayListener,
  styled,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { useDueSchedules } from "./useDueSchedules";
import {
  HighlightColor,
  highlightColors,
} from "../../../theming/highlightColors";
import { paperBorderRadius } from "../../../theming/engravedTheme";
import { ISearchResultEntity } from "../../../serverApi/ISearchResultEntity";
import { IJournal } from "../../../serverApi/IJournal";
import { SearchResultItemRows } from "../../common/itemRows/SearchResultItemRows";
import { Properties } from "../../common/Properties";
import { useAppContext } from "../../../AppContext";
import { getScheduleProperty } from "./scheduleUtils";

const maxPreviewItems = 10;

const screenEdgeDistanceInPx = 16;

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

// Shows a preview of the items on hover. Devices that cannot hover show it on
// the first tap instead and only navigate on the second one.
const DueSchedulesCount: React.FC<{
  color: HighlightColor;
  label: string;
  items: ISearchResultEntity[];
  journals: IJournal[];
}> = ({ color, label, items, journals }) => {
  const theme = useTheme();
  const canHover = useMediaQuery("(hover: hover)");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  return (
    <ClickAwayListener
      onClickAway={(event) => {
        // The preview is rendered in a portal, i.e. outside of the bubble, so a
        // touch on one of its items counts as a click away. Closing on that
        // touchend would unmount the item before its click could navigate.
        if (previewRef.current?.contains(event.target as Node)) {
          return;
        }

        setIsPreviewOpen(false);
      }}
    >
      <Tooltip
        open={isPreviewOpen}
        onOpen={() => setIsPreviewOpen(true)}
        onClose={() => setIsPreviewOpen(false)}
        disableHoverListener={!canHover}
        disableFocusListener={!canHover}
        disableTouchListener={true}
        enterDelay={200}
        placement="left"
        arrow={true}
        slotProps={{
          tooltip: {
            sx: {
              padding: 0,
              maxWidth: 360,
              backgroundColor: theme.palette.background.paper,
              color: theme.palette.text.primary,
              borderRadius: paperBorderRadius,
              boxShadow: theme.shadows[8],
            },
          },
          arrow: { sx: { color: theme.palette.background.paper } },
          popper: {
            // keeps the same distance to the screen edges as the bubbles
            modifiers: [
              {
                name: "preventOverflow",
                options: { padding: screenEdgeDistanceInPx },
              },
            ],
          },
        }}
        title={
          <Preview
            ref={previewRef}
            items={items}
            journals={journals}
            close={() => setIsPreviewOpen(false)}
          />
        }
      >
        <Link
          to="/scheduled"
          aria-label={`${items.length} ${label}`}
          onClick={(e) => {
            if (!canHover && !isPreviewOpen) {
              e.preventDefault();
              setIsPreviewOpen(true);
              return;
            }

            setIsPreviewOpen(false);
          }}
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
        </Link>
      </Tooltip>
    </ClickAwayListener>
  );
};

const Preview: React.FC<{
  ref: React.Ref<HTMLDivElement>;
  items: ISearchResultEntity[];
  journals: IJournal[];
  close: () => void;
}> = ({ ref, items, journals, close }) => {
  const { user } = useAppContext();
  const hiddenCount = items.length - maxPreviewItems;

  return (
    <PreviewRows ref={ref}>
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
    </PreviewRows>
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

const PreviewRows = styled("div")`
  padding: 4px 6px;

  > * + * {
    border-top: 1px solid ${({ theme }) => theme.palette.divider};
  }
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
