import { useQuery } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";

export const useDeletedEntriesQuery = () => {
  const { data } = useQuery({
    queryKey: queryKeysFactory.deletedEntries(),

    queryFn: () => ServerApi.getDeletedEntries(),
  });

  return data;
};
