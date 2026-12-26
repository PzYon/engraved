import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import { useAppContext } from "../../../AppContext";
import { getErrorAlert } from "./getErrorAlert";
import { useReloadUser } from "./useReloadUser";

export const useAddJournalToFavoritesMutation = (journalId: string) => {
  const { setAppAlert } = useAppContext();
  const queryClient = useQueryClient();
  const reloadUser = useReloadUser();

  return useMutation({
    mutationKey: queryKeysFactory.modifyUser(),

    mutationFn: () => ServerApi.addJournalToFavorites(journalId),

    onSuccess: async () => {
      await Promise.all([
        reloadUser(),
        queryClient.invalidateQueries({
          queryKey: queryKeysFactory.prefixes.journalLists(),
        }),
      ]);
    },

    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to add to favorites", error)),
  });
};
