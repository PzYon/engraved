import { useNavigate } from "@tanstack/react-router";
import { IAction } from "./IAction";
import { useEngravedHotkeys } from "./useEngravedHotkeys";
import { AppSearch, knownQueryParams, mergeSearch } from "./searchParamHooks";

export function isNavigationAction(action: IAction): boolean {
  return !!(action.href || Object.keys(action.search ?? {}).length);
}

export function isExternalAction(action: IAction): boolean {
  return !!action.href?.startsWith("http");
}

export function getActionLinkProps(action: IAction) {
  return {
    // Actions with an own href navigate to that route; actions without one only
    // tweak the search params, so they stay on the current route ("."). In both
    // cases we keep `to` and `search` separate: folding the query into `to` would
    // make the router treat it as an opaque path and remount the page, wiping the
    // freshly-set search params.
    to: action.href ?? ".",

    // The search params an internal link/navigation should end up with: the
    // current params merged with the action's (empty/false values are dropped by
    // mergeSearch). Passed to the router as a structured object rather than a
    // hand-built query string, so `to` stays a clean route path. The current
    // params are handed in by the router when it needs them: asking for them
    // here would render every link on screen with each change of the URL.
    search: (current: AppSearch) => mergeSearch(current, action.search ?? {}),

    // Don't let the router scroll to the top for actions that only open a panel on
    // the current view: either there's no href (we stay on "."), or the action
    // sets an action-key (a panel on the same page, even when it carries the
    // current page's href). Real page navigations (go to journal, home, ...) keep
    // the default resetScroll so they land at the top. `undefined` = router
    // default (true).
    resetScroll:
      !action.href || action.search?.[knownQueryParams.actionKey]
        ? false
        : undefined,
  };
}

export function useNavigationHotkey(action: IAction) {
  const navigate = useNavigate();

  useEngravedHotkeys(
    action.hotkey,
    () => navigate(getActionLinkProps(action)),
    {
      enabled:
        !!action.hotkey &&
        isNavigationAction(action) &&
        !isExternalAction(action),
      enableOnFormTags: ["textarea", "input"],
    },
  );
}
