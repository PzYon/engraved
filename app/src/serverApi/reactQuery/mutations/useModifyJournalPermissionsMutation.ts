import { ServerApi } from "../../ServerApi";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { invalidateJournalsAndEntities } from "./invalidateJournalsAndEntities";
import { IUpdatePermissions } from "../../IUpdatePermissions";
import { useAppContext } from "../../../AppContext";
import { getErrorAlert } from "./getErrorAlert";

export const useModifyJournalPermissionsMutation = (journalId: string) => {
  const { setAppAlert } = useAppContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: queryKeysFactory.journal(journalId),

    mutationFn: (variables: { newPermissions: IUpdatePermissions }) =>
      ServerApi.modifyJournalPermissions(journalId, variables.newPermissions),

    onSuccess: async () => {
      setAppAlert({
        title: `Modified journal permissions`,
        type: "success",
      });

      await invalidateJournalsAndEntities(queryClient);
    },

    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to modify journal permissions", error)),
  });
};
