import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { invalidateJournalsAndEntities } from "./invalidateJournalsAndEntities";
import { ServerApi } from "../../ServerApi";
import { useAppContext } from "../../../AppContext";
import { getErrorAlert } from "./getErrorAlert";

export const useDeleteJournalMutation = (
  journalId: string,
  onSuccess: () => void,
) => {
  const { setAppAlert } = useAppContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: queryKeysFactory.deleteJournal(journalId),

    mutationFn: async () => {
      await ServerApi.deleteJournal(journalId);
    },

    onSuccess: async () => {
      onSuccess();

      setAppAlert({
        title: `Successfully deleted journal.`,
        type: "success",
      });

      await invalidateJournalsAndEntities(queryClient);
    },

    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to delete journal", error)),
  });
};
