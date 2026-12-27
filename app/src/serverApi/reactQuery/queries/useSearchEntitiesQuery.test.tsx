import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../queryClient";
import { queryKeysFactory } from "../queryKeysFactory";
import { useSearchEntitiesQuery } from "./useSearchEntitiesQuery";
import { ServerApi } from "../../ServerApi";
import { ISearchEntitiesResult } from "../../ISearchEntitiesResult";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

describe("useSearchEntitiesQuery", () => {
  let answers: ((result: ISearchEntitiesResult) => void)[];

  const searchEntities = vi.spyOn(ServerApi, "searchEntities");

  beforeEach(() => {
    queryClient.clear();
    answers = [];

    searchEntities.mockReset().mockImplementation(
      (...args) =>
        new Promise((resolve, reject) => {
          answers.push(resolve);
          const signal = args[4];
          signal?.addEventListener("abort", () => reject(signal.reason));
        }),
    );
  });

  const getSignal = (call: number) => searchEntities.mock.calls[call][4];

  it("aborts the search for a text that has been changed", async () => {
    const { result, rerender } = renderHook(
      ({ text }) => useSearchEntitiesQuery({ searchText: text }),
      { wrapper, initialProps: { text: "a" } },
    );

    rerender({ text: "ab" });

    expect(getSignal(0)?.aborted).toBe(true);
    expect(getSignal(1)?.aborted).toBe(false);

    const found = { entities: [], journals: [] };
    await act(async () => answers[1](found));

    await waitFor(() => expect(result.current.data).toEqual(found));
    expect(result.current.isFetching).toBe(false);
  });

  it("caches the scheduled items even when they are not shown anymore", async () => {
    const { unmount } = renderHook(
      () =>
        useSearchEntitiesQuery({
          scheduledOnly: true,
          executeWithoutConditions: true,
        }),
      { wrapper },
    );

    unmount();

    const scheduled = { entities: [], journals: [] };
    await act(async () => answers[0](scheduled));

    expect(
      queryClient.getQueryData(
        queryKeysFactory.entities({
          scheduledOnly: true,
          executeWithoutConditions: true,
        }),
      ),
    ).toEqual(scheduled);
  });
});
