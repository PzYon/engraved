import { useAppContext } from "../../../AppContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { invalidateJournalsAndEntities } from "./invalidateJournalsAndEntities";
import { ServerApi } from "../../ServerApi";
import { IJournal } from "../../IJournal";
import { getErrorAlert } from "./getErrorAlert";

export const useEditJournalMutation = (journalId: string) => {
  const { setAppAlert, reloadUser } = useAppContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: queryKeysFactory.editJournal(journalId),

    mutationFn: async (variables: {
      journal: IJournal;
      tagIds?: string[];
      onSuccess?: () => void;
    }) => {
      await Promise.all([
        variables.tagIds
          ? ServerApi.updateJournalUserTags(journalId, variables.tagIds)
          : Promise.resolve(),
        ServerApi.editJournal(journalId, variables.journal),
      ]);
    },

    onSuccess: async (_, variables) => {
      await Promise.all([
        invalidateJournalsAndEntities(queryClient),

        // Editing tags changes user-scoped data, so refresh the current user.
        variables.tagIds ? reloadUser() : Promise.resolve(),
      ]);

      variables.onSuccess?.();
    },

    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to edit journal", error)),
  });
};
