import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import {
  focusManager,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { queryClient } from "./queryClient";

vi.mock("idb-keyval", () => ({ get: vi.fn(), set: vi.fn(), del: vi.fn() }));

const queryKey = ["some-query"];

describe("queryClient", () => {
  afterEach(() => {
    focusManager.setFocused(undefined);
    queryClient.clear();
  });

  function renderQuery() {
    const queryFn = vi.fn(async () => "loaded");

    renderHook(() => useQuery({ queryKey, queryFn }), {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    });

    return queryFn;
  }

  it("does not load again what has just been loaded", () => {
    queryClient.setQueryData(queryKey, "cached");

    expect(renderQuery()).not.toHaveBeenCalled();
  });

  it("loads again what is older than a few seconds", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
    try {
      queryClient.setQueryData(queryKey, "cached");
      vi.setSystemTime(Date.now() + 11 * 1000);

      expect(renderQuery()).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("loads again what is from before the app was started", async () => {
    // less than the 10 seconds ago, so only the start makes the difference
    queryClient.setQueryData(queryKey, "restored", {
      updatedAt: Date.now() - 8 * 1000,
    });

    const queryFn = renderQuery();

    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1));
  });

  it("loads again when the window gets the focus, however fresh", async () => {
    queryClient.setQueryData(queryKey, "cached");
    const queryFn = renderQuery();

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    await waitFor(() => expect(queryFn).toHaveBeenCalledTimes(1));
  });
});
