import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import { useAppContext } from "../../../AppContext";
import { getErrorAlert } from "./getErrorAlert";

export const useUpdateUserTagsMutation = () => {
  const { setAppAlert, reloadUser } = useAppContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: queryKeysFactory.modifyUser(),

    mutationFn: (variables: { tagNames: Record<string, string> }) =>
      ServerApi.updateUserTags(variables.tagNames),

    onSuccess: async () => {
      await Promise.all([
        reloadUser(),
        queryClient.invalidateQueries({
          queryKey: queryKeysFactory.prefixes.journalLists(),
        }),
      ]);
    },

    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to update tags", error)),
  });
};
