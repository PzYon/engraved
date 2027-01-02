import { IAction } from "./IAction";
import { ActionOrSeparator, actionSeparator } from "./actionSeparator";

// Separates the actions that are always visible from the ones that go into the
// menu. Without any keys there is no menu.
export function splitActions(
  actions: ActionOrSeparator[],
  visibleActionKeys: string[] | undefined,
): { visibleActions: ActionOrSeparator[]; menuActions: IAction[] } {
  const menuActions = visibleActionKeys
    ? actions
        .filter((action) => action !== actionSeparator)
        .filter((action) => !visibleActionKeys.includes(action.key))
    : [];

  // A menu takes as much space as the single action it would hide.
  if (menuActions.length < 2) {
    return { visibleActions: actions, menuActions: [] };
  }

  return {
    visibleActions: actions.filter(
      (action) => action === actionSeparator || !menuActions.includes(action),
    ),
    menuActions,
  };
}
