import React, { useEffect, useMemo } from "react";
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  ChartTypeRegistry,
  DoughnutController,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  TimeScale,
  Title,
  Tooltip,
} from "chart.js";
import { Chart } from "react-chartjs-2";
import "chartjs-adapter-date-fns";
import annotationPlugin from "chartjs-plugin-annotation";
import { createChart } from "./createChart";
import { IChartProps } from "./IChartProps";
import { GroupByTime } from "./consolidation/GroupByTime";

import { useTheme } from "@mui/material";
import { useJournalContext } from "../JournalContext";
import { engravedTheme } from "../../../theming/engravedTheme";

ChartJS.register(
  ArcElement,
  BarController,
  BarElement,
  DoughnutController,
  CategoryScale,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  TimeScale,
  Title,
  Tooltip,
  annotationPlugin,
);

// Must be set before the first chart is created: when changed afterwards, the
// labels are drawn in this font but were laid out for the old one, and overlap.
ChartJS.defaults.font.family = engravedTheme.typography.fontFamily;
ChartJS.defaults.font.size = engravedTheme.typography.htmlFontSize;

const LazyChartJs: React.FC<IChartProps> = ({
  entries,
  journal,
  groupByTime,
  groupByAttribute,
  chartType,
  chartUiProps,
  onEntriesCalculated,
  aggregationMode,
  dateConditions,
}) => {
  const { palette } = useTheme();

  const { toggleAttributeValue } = useJournalContext();

  const chart = useMemo(
    () =>
      entries
        ? createChart(
            entries,
            journal,
            groupByTime ?? GroupByTime.None,
            groupByAttribute ?? "",
            toggleAttributeValue,
            chartType as keyof ChartTypeRegistry,
            palette.primary.main,
            chartUiProps,
            aggregationMode ?? "sum",
            dateConditions,
          )
        : null,
    [
      entries,
      journal,
      groupByTime,
      groupByAttribute,
      toggleAttributeValue,
      chartType,
      palette.primary.main,
      chartUiProps,
      aggregationMode,
      dateConditions,
    ],
  );

  useEffect(() => {
    onEntriesCalculated?.(chart?.data?.datasets?.[0]?.data?.length ?? 0);
  }, [chart, onEntriesCalculated]);

  return chart ? <Chart key={chartType} {...chart} /> : null;
};

export default LazyChartJs;
