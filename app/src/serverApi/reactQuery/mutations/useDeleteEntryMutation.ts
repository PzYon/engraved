import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { invalidateJournalsAndEntities } from "./invalidateJournalsAndEntities";
import { ServerApi } from "../../ServerApi";
import { useAppContext } from "../../../AppContext";
import { getErrorAlert } from "./getErrorAlert";

export const useDeleteEntryMutation = (journalId: string, entryId: string) => {
  const { setAppAlert } = useAppContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: queryKeysFactory.deleteEntry(journalId, entryId),

    mutationFn: () => ServerApi.deleteEntry(entryId),

    onSuccess: async () => {
      await invalidateJournalsAndEntities(queryClient);
    },

    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to delete entry", error)),
  });
};
