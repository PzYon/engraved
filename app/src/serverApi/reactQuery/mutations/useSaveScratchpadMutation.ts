import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import { IScratchpad } from "../../IScratchpad";

export const useSaveScratchpadMutation = () => {
  const queryClient = useQueryClient();

  // No onError: a failed save is kept as a draft and tried again (see
  // useScratchpad).
  return useMutation({
    mutationKey: queryKeysFactory.scratchpad(),

    mutationFn: (content: string) => ServerApi.saveScratchpad(content),

    // A load that is still under way would bring back the text from before
    // this save.
    onMutate: () =>
      queryClient.cancelQueries({ queryKey: queryKeysFactory.scratchpad() }),

    onSuccess: (_, content) =>
      queryClient.setQueryData<IScratchpad>(queryKeysFactory.scratchpad(), {
        content,
      }),
  });
};
