import { useState } from "react";
import { useJournalContext } from "../JournalContext";
import { useAppContext } from "../../../AppContext";

export function useJournalViewState() {
  const { journal, entries: scraps } = useJournalContext();
  const { user } = useAppContext();

  const [activeItemId, setActiveItemId] = useState<string | undefined>(
    undefined,
  );

  return { journal, scraps, user, activeItemId, setActiveItemId };
}
