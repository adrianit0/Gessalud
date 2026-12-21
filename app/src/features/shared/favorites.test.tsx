import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FAVORITES_KEY,
  getFavorites,
  parseFavorites,
  toggleFavorite,
} from "@/features/shared/favorites";
import { FavoritesBar } from "@/features/shared/favorites-bar";

vi.mock("next/navigation", () => ({ usePathname: () => "/gym" }));

afterEach(() => localStorage.clear());

describe("favourites (local only)", () => {
  it("ignores bad data, unknown routes and duplicates", () => {
    expect(parseFavorites(null)).toEqual([]);
    expect(parseFavorites("{nope")).toEqual([]);
    expect(parseFavorites('{"a":1}')).toEqual([]);
    expect(parseFavorites('["/gym","/old","/gym",3,"/sleep"]')).toEqual(["/gym", "/sleep"]);
  });

  it("adds at the end and removes on a second toggle", () => {
    toggleFavorite("/sleep");
    toggleFavorite("/gym");
    expect(getFavorites()).toEqual(["/sleep", "/gym"]);
    expect(localStorage.getItem(FAVORITES_KEY)).toBe('["/sleep","/gym"]');

    toggleFavorite("/sleep");
    expect(getFavorites()).toEqual(["/gym"]);
  });

  it("does not store routes outside Más", () => {
    toggleFavorite("/summary");
    expect(getFavorites()).toEqual([]);
  });

  it("the bar is hidden without favourites and follows changes", () => {
    const { container } = render(<FavoritesBar />);
    expect(container).toBeEmptyDOMElement();

    act(() => {
      toggleFavorite("/shopping");
      toggleFavorite("/gym");
    });
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("aria-label"))).toEqual([
      "Lista de la compra",
      "Gimnasio",
    ]);
    expect(screen.getByText("Compra")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Gimnasio" })).toHaveAttribute("aria-current", "page");

    act(() => toggleFavorite("/shopping"));
    expect(screen.queryByRole("link", { name: "Lista de la compra" })).not.toBeInTheDocument();
  });
});
