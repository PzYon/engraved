import React from "react";
import { getRouteApi, useMatch } from "@tanstack/react-router";
import { JournalDetails } from "./JournalDetails";
import { JournalContextProvider } from "./JournalContextProvider";

const routeApi = getRouteApi("/journals/details/$journalId");

export const JournalPageWrapper: React.FC = () => {
  const { journalId } = routeApi.useParams();

  const isEditPage = !!useMatch({
    from: "/journals/details/$journalId/edit",
    shouldThrow: false,
  });

  return (
    <JournalContextProvider
      key={journalId}
      journalId={journalId}
      needsEntries={!isEditPage}
    >
      <JournalDetails />
    </JournalContextProvider>
  );
};
