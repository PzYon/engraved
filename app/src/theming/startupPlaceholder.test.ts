import html from "../../index.html?raw";
import { engravedTheme, headerHeightInPx } from "./engravedTheme";

// index.html is on screen before any script has run and can therefore not use
// the theme. This makes sure that it is not forgotten when the theme changes.
describe("startup placeholder", () => {
  const { background, primary, text } = engravedTheme.palette;

  it("should have the background of the app", () => {
    expect(html).toContain(`background: ${background.default};`);
  });

  it("should have the height of the header", () => {
    expect(html).toContain(`height: ${headerHeightInPx}px;`);
  });

  it("should have the colors of the header", () => {
    expect(html).toContain(
      `linear-gradient(50deg, ${text.primary} 0%, ${primary.main} 80%)`,
    );
  });
});
