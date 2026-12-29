import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateJournalsAndEntities } from "./invalidateJournalsAndEntities";
import { queryKeysFactory } from "../queryKeysFactory";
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
    mutationFn: async () => {
      await ServerApi.deleteJournal(journalId);
    },

    onSuccess: async () => {
      onSuccess();

      setAppAlert({
        title: `Successfully deleted journal.`,
        type: "success",
      });

      await Promise.all([
        invalidateJournalsAndEntities(queryClient),
        queryClient.invalidateQueries({
          queryKey: queryKeysFactory.deletedEntries(),
        }),
      ]);
    },

    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to delete journal", error)),
  });
};
