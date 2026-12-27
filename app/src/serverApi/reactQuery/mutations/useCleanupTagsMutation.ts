import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import { useAppContext } from "../../../AppContext";
import { getErrorAlert } from "./getErrorAlert";
import { useMutation } from "@tanstack/react-query";

export const useCleanupTagsMutation = () => {
  const { setAppAlert } = useAppContext();

  return useMutation({
    mutationKey: queryKeysFactory.modifyUser(),

    mutationFn: (variables: { isDryRun: boolean }) =>
      ServerApi.cleanupUserTags(variables.isDryRun),

    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to clean up tags", error)),
  });
};
