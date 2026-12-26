import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import { useAppContext } from "../../../AppContext";
import { getErrorAlert } from "./getErrorAlert";
import { useMutation, useQueryClient } from "@tanstack/react-query";

export const useCleanupTagsMutation = () => {
  const { setAppAlert } = useAppContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: queryKeysFactory.modifyUser(),

    mutationFn: (variables: { isDryRun: boolean }) =>
      ServerApi.cleanupUserTags(variables.isDryRun),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeysFactory.modifyUser(),
      });
    },

    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to clean up tags", error)),
  });
};
