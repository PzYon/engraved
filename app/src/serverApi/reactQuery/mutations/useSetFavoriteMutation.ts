import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import { useAppContext } from "../../../AppContext";
import { getErrorAlert } from "./getErrorAlert";

export const useSetFavoriteMutation = (journalId: string) => {
  const { setAppAlert, reloadUser } = useAppContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: queryKeysFactory.modifyUser(),

    mutationFn: (variables: { isFavorite: boolean }) =>
      variables.isFavorite
        ? ServerApi.addJournalToFavorites(journalId)
        : ServerApi.removeJournalFromFavorites(journalId),

    onSuccess: async () => {
      await Promise.all([
        reloadUser(),
        queryClient.invalidateQueries({
          queryKey: queryKeysFactory.prefixes.journalLists(),
        }),
      ]);
    },

    onError: (error, variables) =>
      setAppAlert(
        getErrorAlert(
          variables.isFavorite
            ? "Failed to add to favorites"
            : "Failed to remove from favorites",
          error,
        ),
      ),
  });
};
