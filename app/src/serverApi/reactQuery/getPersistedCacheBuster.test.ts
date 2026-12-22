import { getPersistedCacheBuster } from "./getPersistedCacheBuster";

describe("getPersistedCacheBuster", () => {
  it("should stay the same when only the version changes", () => {
    expect(
      getPersistedCacheBuster({ apiSchemaHash: "a", version: "1" }, "me"),
    ).toBe(getPersistedCacheBuster({ apiSchemaHash: "a", version: "2" }, "me"));
  });

  it("should change when the API schema changes", () => {
    expect(
      getPersistedCacheBuster({ apiSchemaHash: "a", version: "1" }, "me"),
    ).not.toBe(
      getPersistedCacheBuster({ apiSchemaHash: "b", version: "1" }, "me"),
    );
  });

  it("should change when the user changes", () => {
    const build = { apiSchemaHash: "a", version: "1" };

    expect(getPersistedCacheBuster(build, "me")).not.toBe(
      getPersistedCacheBuster(build, "you"),
    );
  });

  it("should change with the version when there is no hash", () => {
    expect(
      getPersistedCacheBuster({ apiSchemaHash: "", version: "1" }, "me"),
    ).not.toBe(
      getPersistedCacheBuster({ apiSchemaHash: "", version: "2" }, "me"),
    );
  });
});
