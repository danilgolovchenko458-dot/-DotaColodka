import { describe, expect, it } from "vitest";
import { liveThemeForSide } from "../src/components/LiveBackground";

describe("живой фон", () => {
  it("тема фона следует за стороной: Свет — light, Тьма — dark", () => {
    expect(liveThemeForSide("radiant")).toBe("light");
    expect(liveThemeForSide("dire")).toBe("dark");
  });
});
