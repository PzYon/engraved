import React, { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ClickAwayListener,
  styled,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { IDueScheduleItem, useDueSchedules } from "./useDueSchedules";
import { highlightColors } from "../../../theming/highlightColors";

const maxPreviewItems = 10;

export const DueSchedulesBubble: React.FC = () => {
  const { overdue, dueToday } = useDueSchedules();

  if (!overdue.length && !dueToday.length) {
    return null;
  }

  return (
    <Host>
      {overdue.length ? (
        <DueSchedulesCount
          className="overdue"
          label="overdue"
          items={overdue}
        />
      ) : null}
      {dueToday.length ? (
        <DueSchedulesCount
          className="due-today"
          label="due today"
          items={dueToday}
        />
      ) : null}
    </Host>
  );
};

// Shows a preview of the items on hover. Devices that cannot hover show it on
// the first tap instead and only navigate on the second one.
const DueSchedulesCount: React.FC<{
  className: string;
  label: string;
  items: IDueScheduleItem[];
}> = ({ className, label, items }) => {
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
        placement="left"
        title={<Preview items={items} />}
      >
        <Count
          to="/scheduled"
          className={className}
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

const Preview: React.FC<{ items: IDueScheduleItem[] }> = ({ items }) => {
  const hiddenCount = items.length - maxPreviewItems;

  return (
    <PreviewList>
      {items.slice(0, maxPreviewItems).map((item) => (
        <li key={item.id}>{item.title || "Untitled"}</li>
      ))}
      {hiddenCount > 0 ? <li>+{hiddenCount} more</li> : null}
    </PreviewList>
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

  &.overdue {
    background-color: ${highlightColors.red.background};
    color: ${highlightColors.red.text};
  }

  &.due-today {
    background-color: ${highlightColors.yellow.background};
    color: ${highlightColors.yellow.text};
  }
`;

const PreviewList = styled("ul")`
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 250px;
  }
`;
