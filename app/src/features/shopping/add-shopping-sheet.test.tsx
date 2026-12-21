import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EMPTY_FOOD_NUTRITION, type Food } from "@/features/foods/api";
import type { ShoppingItem } from "@/features/shopping/api";
import { AddShoppingSheet } from "@/features/shopping/add-shopping-sheet";
import { productKey } from "@/features/shopping/schemas";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const rice: Food = {
  id: "rice",
  name: "Arroz",
  unit: "gr",
  caloriesReference: 350,
  caloriesPending: false,
  deletedAt: null,
  ...EMPTY_FOOD_NUTRITION,
  brand: null,
  servingSize: null,
  isFavorite: true,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  syncedAt: null,
};

const milk: Food = { ...rice, id: "milk", name: "Leche", unit: "ml", isFavorite: false };

const recentBread: ShoppingItem = {
  id: "s1",
  foodId: null,
  name: "Pan de molde",
  quantity: 2,
  unit: "ud",
  isBought: true,
  archivedAt: "2026-12-10T00:00:00Z",
  createdAt: "2026-12-09T00:00:00Z",
};

function renderSheet(pendingKeys = new Set<string>()) {
  const onAdd = vi.fn().mockResolvedValue(undefined);
  const onCreateFood = vi.fn();
  render(
    <AddShoppingSheet
      foods={[rice, milk]}
      recent={[recentBread]}
      pendingKeys={pendingKeys}
      onAdd={onAdd}
      onCreateFood={onCreateFood}
    />,
  );
  return { onAdd, user: userEvent.setup() };
}

describe("AddShoppingSheet", () => {
  it("muestra Recientes, Favoritos y Alimentos", async () => {
    const { user } = renderSheet();
    expect(screen.getByRole("tab", { name: "Recientes" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Pan de molde")).toBeInTheDocument();
    expect(screen.getByText("La última vez: 2 ud")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Favoritos/ }));
    expect(screen.getByText("Arroz")).toBeInTheDocument();
    expect(screen.queryByText("Leche")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Alimentos" }));
    expect(screen.getByText("Arroz")).toBeInTheDocument();
    expect(screen.getByText("Leche")).toBeInTheDocument();
  });

  it("el registro rápido pide el nombre y la cantidad (1 ud por defecto)", async () => {
    const { onAdd, user } = renderSheet();
    await user.click(screen.getByRole("button", { name: "Registro rápido" }));
    await user.type(screen.getByLabelText("¿Qué quieres comprar?"), "  Papel de cocina ");
    expect(screen.getByLabelText("Cantidad")).toHaveValue("1");
    expect(screen.getByLabelText("Unidad")).toHaveValue("ud");
    await user.click(screen.getByRole("button", { name: "Más cantidad" }));
    await user.click(screen.getByRole("button", { name: "Añadir a la compra" }));
    expect(onAdd).toHaveBeenCalledWith([
      { foodId: null, name: "Papel de cocina", quantity: 2, unit: "ud" },
    ]);
    expect(await screen.findByText("«Papel de cocina» añadido a la lista")).toBeInTheDocument();
  });

  it("el registro rápido pide un nombre y permite dejarlo sin cantidad", async () => {
    const { onAdd, user } = renderSheet();
    await user.click(screen.getByRole("button", { name: "Registro rápido" }));
    await user.click(screen.getByRole("button", { name: "Añadir a la compra" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Escribe qué quieres comprar");
    expect(onAdd).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("¿Qué quieres comprar?"), "Pilas");
    await user.clear(screen.getByLabelText("Cantidad"));
    await user.click(screen.getByRole("button", { name: "Añadir a la compra" }));
    expect(onAdd).toHaveBeenCalledWith([
      { foodId: null, name: "Pilas", quantity: null, unit: null },
    ]);
  });

  it("tanto el + como tocar un alimento piden la cantidad", async () => {
    const { onAdd, user } = renderSheet();
    await user.click(screen.getByRole("tab", { name: "Alimentos" }));
    await user.click(screen.getByRole("button", { name: "Añadir Arroz a la compra" }));
    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Cantidad")).toHaveValue("1");
    await user.click(screen.getByRole("button", { name: "Añadir a la compra" }));
    expect(onAdd).toHaveBeenLastCalledWith([
      { foodId: "rice", name: "Arroz", quantity: 1, unit: "ud" },
    ]);

    await user.click(screen.getByRole("button", { name: /^Leche/ }));
    await user.selectOptions(screen.getByLabelText("Unidad"), "ml");
    await user.clear(screen.getByLabelText("Cantidad"));
    await user.type(screen.getByLabelText("Cantidad"), "1,5");
    await user.click(screen.getByRole("button", { name: "Más cantidad" }));
    await user.click(screen.getByRole("button", { name: "Añadir a la compra" }));
    expect(onAdd).toHaveBeenLastCalledWith([
      { foodId: "milk", name: "Leche", quantity: 101.5, unit: "ml" },
    ]);
  });

  it("en Recientes propone la cantidad de la última vez", async () => {
    const { onAdd, user } = renderSheet();
    await user.click(
      screen.getByRole("button", { name: "Añadir Pan de molde a la compra otra vez" }),
    );
    expect(screen.getByLabelText("Cantidad")).toHaveValue("2");
    await user.click(screen.getByRole("button", { name: "Menos cantidad" }));
    await user.click(screen.getByRole("button", { name: "Añadir a la compra" }));
    expect(onAdd).toHaveBeenLastCalledWith([
      { foodId: null, name: "Pan de molde", quantity: 1, unit: "ud" },
    ]);
  });

  it("marca lo que ya está en la lista y busca también lo apuntado a mano", async () => {
    const { onAdd, user } = renderSheet(
      new Set([productKey({ foodId: "rice", name: "Arroz" }), productKey(recentBread)]),
    );
    expect(screen.getByText("En la lista")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Buscar alimentos para la compra"), "molde");
    expect(screen.getByText("Pan de molde")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Buscar alimentos para la compra"));
    await user.type(screen.getByLabelText("Buscar alimentos para la compra"), "Pilas");
    await user.click(screen.getByRole("button", { name: "Añadir «Pilas» a la compra" }));
    expect(screen.getByLabelText("¿Qué quieres comprar?")).toHaveValue("Pilas");
    await user.click(screen.getByRole("button", { name: "Añadir a la compra" }));
    expect(onAdd).toHaveBeenLastCalledWith([
      { foodId: null, name: "Pilas", quantity: 1, unit: "ud" },
    ]);
  });
});
