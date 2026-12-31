import { removeQueryStrings } from "./removeQueryStrings";

describe("removeQueryStrings", () => {
  it("keeps the rest of the URL", () => {
    const url = "https://api.engraved.me/api/journals";
    const item = {
      name: "dependency",
      baseData: {
        name: `GET ${url}?searchText=private`,
        target: `${url}?searchText=private`,
        data: `GET ${url}?searchText=private&favoritesOnly=true`,
        duration: 12,
      },
    };

    removeQueryStrings(item);

    expect(item.baseData).toEqual({
      name: `GET ${url}`,
      target: url,
      data: `GET ${url}`,
      duration: 12,
    });
  });

  it("ignores items without data", () => {
    expect(() => removeQueryStrings({ name: "empty" })).not.toThrow();
  });
});
