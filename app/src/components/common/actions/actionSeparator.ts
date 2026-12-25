import { IAction } from "./IAction";

export const actionSeparator = "separator" as const;

export type ActionOrSeparator = IAction | typeof actionSeparator;
