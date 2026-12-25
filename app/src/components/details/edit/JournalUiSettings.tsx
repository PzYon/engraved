import React from "react";
import {
  Checkbox,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  SelectChangeEvent,
  styled,
  TextField,
} from "@mui/material";
import FilterAltOutlined from "@mui/icons-material/FilterAltOutlined";
import FunctionsOutlined from "@mui/icons-material/FunctionsOutlined";
import HistoryToggleOff from "@mui/icons-material/HistoryToggleOff";
import PanToolOutlined from "@mui/icons-material/PanToolOutlined";
import ShowChartOutlined from "@mui/icons-material/ShowChartOutlined";
import { GroupByTimeSelector } from "../chart/grouping/GroupByTimeSelector";
import { GridContainer, GridItem } from "../../common/Grid";
import {
  ChartTypeSelector,
  MyChartType,
} from "../chart/grouping/ChartTypeSelector";
import { journalDefaultUiSettings } from "../journalDefaultUiSettings";
import { AggregationModeSelector } from "../chart/AggregationModeSelector";
import {
  AggregationMode,
  FooterRowMode,
  IJournalUiSettings,
  StreakMode,
} from "./IJournalUiSettings";
import { GroupByTime } from "../chart/consolidation/GroupByTime";
import { DateFilterConfigSelector } from "../filters/DateFilterConfigSelector";
import { DateFilterConfig } from "./DateFilterConfig";

export const JournalUiSettings: React.FC<{
  uiSettings: IJournalUiSettings;
  onChange: (uiSettings: IJournalUiSettings) => void;
}> = ({ uiSettings, onChange }) => {
  return (
    <Host>
      <GridContainer>
        <GridItem>
          <FormControlLabel
            control={
              <Checkbox
                checked={uiSettings.showChart}
                onChange={(_, checked) =>
                  onChange({ ...uiSettings, showChart: checked })
                }
                icon={<ShowChartOutlined sx={{ opacity: 0.5 }} />}
                checkedIcon={<ShowChartOutlined />}
              />
            }
            label="Show chart by default"
          />
        </GridItem>

        <GridItem>
          <FormControlLabel
            control={
              <Checkbox
                checked={uiSettings.showAgenda}
                onChange={(_, checked) =>
                  onChange({ ...uiSettings, showAgenda: checked })
                }
                icon={<HistoryToggleOff sx={{ opacity: 0.5 }} />}
                checkedIcon={<HistoryToggleOff />}
              />
            }
            label="Show agenda view by default"
          />
        </GridItem>

        <GridItem>
          <FormControlLabel
            control={
              <Checkbox
                checked={uiSettings.showFilters}
                onChange={(_, checked) =>
                  onChange({ ...uiSettings, showFilters: checked })
                }
                icon={<FilterAltOutlined sx={{ opacity: 0.5 }} />}
                checkedIcon={<FilterAltOutlined />}
              />
            }
            label="Show filters by default"
          />
        </GridItem>

        <GridItem>
          <FormControlLabel
            control={
              <Checkbox
                checked={uiSettings.showGroupTotals}
                onChange={(_, checked) =>
                  onChange({ ...uiSettings, showGroupTotals: checked })
                }
                icon={<FunctionsOutlined sx={{ opacity: 0.5 }} />}
                checkedIcon={<FunctionsOutlined />}
              />
            }
            label="Show group aggregations by default"
          />
        </GridItem>

        <GridItem>
          <FormControlLabel
            control={
              <Checkbox
                checked={uiSettings.showThresholds}
                onChange={(_, checked) =>
                  onChange({ ...uiSettings, showThresholds: checked })
                }
                icon={<PanToolOutlined sx={{ opacity: 0.5 }} />}
                checkedIcon={<PanToolOutlined />}
              />
            }
            label="Show thresholds by default"
          />
        </GridItem>

        <GridItem>
          <FormControl sx={{ width: "100%" }}>
            <InputLabel id="streak-mode-label">Streak mode</InputLabel>
            <Select
              id="streak-mode"
              labelId="streak-label"
              label="Streak mode"
              value={uiSettings.streak?.mode}
              onChange={(event: SelectChangeEvent) => {
                onChange({
                  ...uiSettings,
                  streak: {
                    mode: event.target.value as StreakMode,
                  },
                });
              }}
            >
              <MenuItem value="none">-</MenuItem>
              <MenuItem value="positive">Positive</MenuItem>
              <MenuItem value="negative">Negative</MenuItem>
            </Select>
          </FormControl>
        </GridItem>

        <GridItem>
          <FormControl sx={{ width: "100%" }}>
            <InputLabel id="footer-row-mode-label">Footer Row Mode</InputLabel>
            <Select
              id="footer-row"
              labelId="footer-row-mode-label"
              label="Footer Row Mode"
              value={uiSettings.footerRowMode}
              onChange={(event: SelectChangeEvent) => {
                onChange({
                  ...uiSettings,
                  footerRowMode: event.target.value as FooterRowMode,
                });
              }}
            >
              <MenuItem value="bottom">Bottom</MenuItem>
              <MenuItem value="top">Top</MenuItem>
              <MenuItem value="both">Both</MenuItem>
            </Select>
          </FormControl>
        </GridItem>

        <GridItem>
          <TextField
            label="Y-Axis Unit"
            sx={{ width: "100%" }}
            value={uiSettings.yAxisUnit}
            onChange={(x) => {
              onChange({ ...uiSettings, yAxisUnit: x.target.value });
            }}
          />
        </GridItem>

        <GridItem sx={{ display: "flex", flexDirection: "row", gap: 2 }}>
          <TextField
            label="Scales Y-min"
            type="number"
            value={uiSettings.fixedScales?.min ?? ""}
            onChange={(x) => {
              onChange({
                ...uiSettings,
                fixedScales: {
                  ...uiSettings.fixedScales,
                  min: parseOptionalNumber(x.target.value),
                },
              });
            }}
          />
          <TextField
            label="Scales Y-max"
            type="number"
            value={uiSettings.fixedScales?.max ?? ""}
            onChange={(x) => {
              onChange({
                ...uiSettings,
                fixedScales: {
                  ...uiSettings.fixedScales,
                  max: parseOptionalNumber(x.target.value),
                },
              });
            }}
          />
        </GridItem>

        <GridItem>
          <ChartTypeSelector
            chartType={
              (uiSettings.chartType ??
                journalDefaultUiSettings.chartType) as MyChartType
            }
            onChange={(chartType) => {
              onChange({ ...uiSettings, chartType });
            }}
          />
        </GridItem>

        <GridItem>
          <DateFilterConfigSelector
            dateFilterConfig={
              (uiSettings.dateFilter ??
                journalDefaultUiSettings.dateFilter) as DateFilterConfig
            }
            setDateFilterConfig={(config) => {
              onChange({ ...uiSettings, dateFilter: config });
            }}
          />
        </GridItem>

        <GridItem>
          <GroupByTimeSelector
            sx={{ width: "100%" }}
            groupByTime={
              (uiSettings.groupByTime ??
                journalDefaultUiSettings.groupByTime) as GroupByTime
            }
            onChange={(groupByTime) => {
              onChange({ ...uiSettings, groupByTime });
            }}
          />
        </GridItem>

        <GridItem>
          <AggregationModeSelector
            aggregationMode={
              (uiSettings.aggregationMode ??
                journalDefaultUiSettings.aggregationMode) as AggregationMode
            }
            onChange={(aggregationMode) => {
              onChange({ ...uiSettings, aggregationMode });
            }}
          />
        </GridItem>
      </GridContainer>
    </Host>
  );
};

const Host = styled("div")``;

function parseOptionalNumber(value: string): number | undefined {
  return value === "" ? undefined : Number(value);
}
