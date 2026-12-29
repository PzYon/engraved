import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateJournalsAndEntities } from "./invalidateJournalsAndEntities";
import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import { useAppContext } from "../../../AppContext";
import { getErrorAlert } from "./getErrorAlert";

export const useDeleteEntryMutation = (entryId: string) => {
  const { setAppAlert } = useAppContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => ServerApi.deleteEntry(entryId),

    onSuccess: async () => {
      await Promise.all([
        invalidateJournalsAndEntities(queryClient),
        queryClient.invalidateQueries({
          queryKey: queryKeysFactory.deletedEntries(),
        }),
      ]);
    },

    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to delete entry", error)),
  });
};
