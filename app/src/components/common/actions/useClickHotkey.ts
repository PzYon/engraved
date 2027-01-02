import { IAction } from "./IAction";
import { useEngravedHotkeys } from "./useEngravedHotkeys";

export function useClickHotkey(action: IAction) {
  useEngravedHotkeys(
    action.hotkey,
    (keyboardEvent) => {
      keyboardEvent.preventDefault();
      action.onClick?.();
    },
    {
      enabled: !!action.hotkey && !!action.onClick,
      enableOnFormTags: ["textarea", "input"],
    },
  );
}
