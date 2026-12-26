import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import { ICommandResult } from "../../ICommandResult";
import { JournalType } from "../../JournalType";
import { useAppContext } from "../../../AppContext";
import { getErrorAlert } from "./getErrorAlert";

export const useAddJournalMutation = (
  name: string,
  description: string,
  journalType: JournalType,
  onAdded: (result: ICommandResult) => Promise<void>,
) => {
  const { setAppAlert } = useAppContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: queryKeysFactory.addJournal(),
    mutationFn: () => ServerApi.addJournal(name, description, journalType),
    onSuccess: async (result: ICommandResult) => {
      await onAdded(result);

      await queryClient.invalidateQueries({
        queryKey: queryKeysFactory.prefixes.journalLists(),
      });

      setAppAlert({
        title: `Added journal ${name}`,
        type: "success",
      });
    },
    onError: (error) =>
      setAppAlert(getErrorAlert("Failed to add journal", error)),
  });
};
