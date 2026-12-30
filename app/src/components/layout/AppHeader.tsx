import React from "react";
import { Link } from "@tanstack/react-router";
import { Box, styled, Typography, useTheme } from "@mui/material";
import { useAppContext } from "../../AppContext";
import { ActionIconButtonGroup } from "../common/actions/ActionIconButtonGroup";
import { User } from "../common/User";
import { DeviceWidth, useDeviceWidth } from "../common/useDeviceWidth";
import { usePageContext } from "./pages/PageContext";
import { Typing } from "../common/Typing";
import { PulsatingDot } from "../common/PulsatingDot";
import { RefreshData } from "../common/RefreshData";
import { AppContent } from "./AppContent";
import { ActionIconButton } from "../common/actions/ActionIconButton";
import { PageFilters } from "../common/search/PageFilters";
import { VersionChecker } from "../../VersionChecker";
import { OfflineIndicator } from "../../OfflineIndicator";
import { SessionExpiredIndicator } from "../../serverApi/authentication/SessionExpiredIndicator";
import { Titles } from "./Titles";
import { ActionFactory } from "../common/actions/ActionFactory";
import { ActionOrSeparator } from "../common/actions/actionSeparator";
import { ActionLink } from "../common/actions/ActionLink";
import { PageTabs } from "./tabs/PageTabs";
import { useDisplayModeContext } from "../overview/overviewList/DisplayModeContext";
import { FilterMode } from "./pages/PageContext";
import { headerHeightInPx } from "../../theming/engravedTheme";
import { AppMenuLauncher } from "./menu/AppMenuLauncher";

export const AppHeader: React.FC = () => {
  const { user } = useAppContext();

  const {
    title,
    subTitle,
    hideActions,
    pageActions: pageActionsFromContext,
    pageActionRoutes,
    filterMode,
    showFilters,
    setShowFilters,
    tabs,
  } = usePageContext();

  const { palette } = useTheme();

  const { isCompact, setIsCompact } = useDisplayModeContext();

  // const loc = useLocation();
  //
  // useEffect(() => {
  //   console.log(`Router: Navigating to ${loc.pathname}${loc.search}`);
  // }, [loc.key, loc.pathname, loc.search]);

  const deviceWidth = useDeviceWidth();
  const isSmall = deviceWidth === DeviceWidth.Small;

  const pageActions = getPageActions(
    filterMode,
    showFilters,
    setShowFilters,
    pageActionsFromContext,
  );

  return (
    <>
      <Box
        component="header"
        sx={{
          position: "sticky",
          top: 0,
          zIndex: "appBar",
          background: `linear-gradient(50deg, ${palette.text.primary} 0%, ${palette.primary.main} 80%)`,
          mb: 2,
        }}
      >
        <AppContent scope="header">
          <ContentWrapper
            sx={{ display: "flex", height: `${headerHeightInPx}px` }}
          >
            <AppMenuLauncher />
            <div style={{ flexGrow: 1 }}>
              <ActionLink action={ActionFactory.goHome()}>
                <Typography
                  variant="h1"
                  sx={{
                    fontSize: "35px",
                    marginTop: "-10px",
                    display: "inline-block",
                  }}
                >
                  <Typing
                    textToType={isSmall ? "e" : "engraved"}
                    noTypos={isSmall}
                    renderOnComplete={<PulsatingDot />}
                  />
                </Typography>
              </ActionLink>
            </div>

            <VersionChecker />
            <OfflineIndicator />
            <SessionExpiredIndicator />

            <RefreshData />

            <ActionIconButton
              action={ActionFactory.toggleDisplayMode(isCompact, setIsCompact)}
            />
            <ActionIconButton action={ActionFactory.goToGlobalSearch()} />
            <ActionIconButton action={ActionFactory.goTo()} />
            <ActionIconButton action={ActionFactory.quickAdd()} />
            <ActionIconButton action={ActionFactory.scratchpad()} />

            <Link to="/settings">
              <User user={user} />
            </Link>
          </ContentWrapper>
        </AppContent>
      </Box>
      <div>
        <AppContent>
          <ContentWrapper
            style={
              isSmall
                ? { flexDirection: "column", alignItems: "start" }
                : undefined
            }
          >
            <Titles title={title} subTitle={subTitle} />

            <ActionsAndTabContainer isSmall={isSmall}>
              {hideActions ? null : (
                <ActionIconButtonGroup
                  actions={pageActions}
                  testId="page-actions"
                />
              )}
              <PageTabs tabs={tabs} />
            </ActionsAndTabContainer>
          </ContentWrapper>
          {pageActionRoutes}
        </AppContent>

        <AppContent scope="body">
          <PageFilters />
        </AppContent>
      </div>
    </>
  );
};

function getPageActions(
  filterMode: FilterMode,
  showFilters: boolean,
  setShowFilters: (showFilters: boolean) => void,
  pageActionsFromContext: ActionOrSeparator[],
): ActionOrSeparator[] {
  return filterMode
    ? [
        ActionFactory.toggleFilters(showFilters, setShowFilters, true),
        ...pageActionsFromContext,
      ]
    : pageActionsFromContext;
}

const ContentWrapper = styled("div")`
  display: flex;
  align-items: center;

  a {
    color: ${(p) => p.theme.palette.common.white} !important;
  }
`;

const ActionsAndTabContainer = styled("div")<{ isSmall: boolean }>`
  width: 100%;
  display: flex;
  justify-content: end;
  margin-top: ${(p) => (p.isSmall ? p.theme.spacing(2) : 0)};
  flex-wrap: wrap;
`;
