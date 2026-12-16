import React, { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ClickAwayListener,
  styled,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { IDueScheduleItem, useDueSchedules } from "./useDueSchedules";
import {
  HighlightColor,
  highlightColors,
} from "../../../theming/highlightColors";
import { paperBorderRadius } from "../../../theming/engravedTheme";

const maxPreviewItems = 10;

export const DueSchedulesBubble: React.FC = () => {
  const { overdue, dueToday } = useDueSchedules();

  if (!overdue.length && !dueToday.length) {
    return null;
  }

  return (
    <Host>
      {overdue.length ? (
        <DueSchedulesCount color="red" label="overdue" items={overdue} />
      ) : null}
      {dueToday.length ? (
        <DueSchedulesCount color="yellow" label="due today" items={dueToday} />
      ) : null}
    </Host>
  );
};

// Shows a preview of the items on hover. Devices that cannot hover show it on
// the first tap instead and only navigate on the second one.
const DueSchedulesCount: React.FC<{
  color: HighlightColor;
  label: string;
  items: IDueScheduleItem[];
}> = ({ color, label, items }) => {
  const theme = useTheme();
  const canHover = useMediaQuery("(hover: hover)");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  return (
    <ClickAwayListener onClickAway={() => setIsPreviewOpen(false)}>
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
              maxWidth: 320,
              backgroundColor: theme.palette.background.paper,
              color: theme.palette.text.primary,
              borderRadius: paperBorderRadius,
              boxShadow: theme.shadows[8],
            },
          },
          arrow: { sx: { color: theme.palette.background.paper } },
        }}
        title={<Preview color={color} label={label} items={items} />}
      >
        <Count
          to="/scheduled"
          sx={{
            backgroundColor: highlightColors[color].background,
            color: highlightColors[color].text,
          }}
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
          <Typography component="span">{items.length}</Typography>
        </Count>
      </Tooltip>
    </ClickAwayListener>
  );
};

const Preview: React.FC<{
  color: HighlightColor;
  label: string;
  items: IDueScheduleItem[];
}> = ({ color, label, items }) => {
  const hiddenCount = items.length - maxPreviewItems;

  return (
    <>
      <PreviewHeader
        sx={{
          backgroundColor: highlightColors[color].background,
          color: highlightColors[color].text,
        }}
      >
        {items.length} {label}
      </PreviewHeader>
      <PreviewList>
        {items.slice(0, maxPreviewItems).map((item) => (
          <li key={item.id}>{item.title || "Untitled"}</li>
        ))}
        {hiddenCount > 0 ? <li className="more">+{hiddenCount} more</li> : null}
      </PreviewList>
    </>
  );
};

const Host = styled("div")`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
`;

const Count = styled(Link)`
  min-width: 28px;
  padding: 2px 8px;
  border-radius: 45px;
  border: 2px solid ${({ theme }) => theme.palette.common.white};
  box-shadow: ${({ theme }) => theme.shadows[3]};
  text-align: center;
  text-decoration: none;
`;

const PreviewHeader = styled("div")`
  border-radius: ${paperBorderRadius} ${paperBorderRadius} 0 0;
  padding: 6px 14px;
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
`;

const PreviewList = styled("ul")`
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.9rem;

  li {
    padding: 8px 14px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  li + li {
    border-top: 1px solid ${({ theme }) => theme.palette.divider};
  }

  li.more {
    color: ${({ theme }) => theme.palette.text.secondary};
    font-style: italic;
  }
`;
