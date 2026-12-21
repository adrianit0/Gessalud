import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ShoppingItem } from "@/features/shopping/api";
import { ShoppingRow } from "@/features/shopping/shopping-row";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const milk: ShoppingItem = {
  id: "s1",
  foodId: "milk",
  name: "Leche",
  quantity: 1.5,
  unit: "ml",
  isBought: false,
  archivedAt: null,
  createdAt: "2026-12-21T00:00:00Z",
};

function renderRow(item: ShoppingItem) {
  const onSaveQuantity = vi.fn().mockResolvedValue(undefined);
  render(
    <ul>
      <ShoppingRow
        item={item}
        busy={false}
        onToggleBought={vi.fn()}
        onRemove={vi.fn()}
        onSaveQuantity={onSaveQuantity}
      />
    </ul>,
  );
  return { onSaveQuantity, user: userEvent.setup() };
}

describe("ShoppingRow", () => {
  it("muestra la cantidad con su unidad y el lápiz para editarla", async () => {
    const { onSaveQuantity, user } = renderRow(milk);
    expect(screen.getByText("1,5 ml")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Editar cantidad de Leche" }));
    const field = screen.getByLabelText("Cantidad de Leche");
    expect(field).toHaveValue("1,5");
    await user.clear(field);
    await user.type(field, "2");
    await user.selectOptions(screen.getByLabelText("Unidad de Leche"), "ud");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(onSaveQuantity).toHaveBeenCalledWith(2, "ud");
    expect(screen.queryByLabelText("Cantidad de Leche")).not.toBeInTheDocument();
  });

  it("vaciar la cantidad la quita; cero es un error", async () => {
    const { onSaveQuantity, user } = renderRow(milk);
    await user.click(screen.getByRole("button", { name: "Editar cantidad de Leche" }));
    const field = screen.getByLabelText("Cantidad de Leche");
    await user.clear(field);
    await user.type(field, "0");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(screen.getByRole("alert")).toHaveTextContent("mayor que 0");
    expect(onSaveQuantity).not.toHaveBeenCalled();

    await user.clear(field);
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(onSaveQuantity).toHaveBeenCalledWith(null, null);
  });

  it("una línea sin cantidad muestra solo el nombre", () => {
    renderRow({ ...milk, quantity: null, unit: null });
    expect(screen.getByText("Leche")).toBeInTheDocument();
    expect(screen.queryByText(/ml|ud|gr/)).not.toBeInTheDocument();
  });
});
