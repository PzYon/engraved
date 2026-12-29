import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import { useAppContext } from "../../../AppContext";
import { getErrorAlert } from "./getErrorAlert";

// Removes the given one, or all of them.
export const useRemoveDeletedEntriesMutation = () => {
  const { setAppAlert } = useAppContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id }: { id?: string }) =>
      id ? ServerApi.removeDeletedEntry(id) : ServerApi.clearDeletedEntries(),

    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeysFactory.deletedEntries(),
      }),

    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to remove deleted items", error)),
  });
};
