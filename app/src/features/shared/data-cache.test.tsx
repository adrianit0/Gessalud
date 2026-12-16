import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AppDataProvider, useResource, type Resource } from "./data-cache";

function Consumer({ resource, label }: { resource: Resource<number[]>; label: string }) {
  const state = useResource(resource);
  return (
    <div>
      <span data-testid={`${label}-state`}>{state.loaded ? "loaded" : "loading"}</span>
      <span data-testid={`${label}-data`}>{JSON.stringify(state.data ?? null)}</span>
      <button type="button" onClick={() => void state.refresh()}>
        {label}-refresh
      </button>
      <button type="button" onClick={() => state.setData([9])}>
        {label}-set
      </button>
    </div>
  );
}

function Harness({ resource }: { resource: Resource<number[]> }) {
  const [showB, setShowB] = useState(false);
  return (
    <AppDataProvider>
      <Consumer resource={resource} label="a" />
      <button type="button" onClick={() => setShowB(true)}>
        mount-b
      </button>
      {showB ? <Consumer resource={resource} label="b" /> : null}
    </AppDataProvider>
  );
}

describe("useResource", () => {
  it("carga una vez y sirve la caché a un consumidor que entra después (sin refetch)", async () => {
    const fetch = vi.fn().mockResolvedValue([1, 2]);
    const resource: Resource<number[]> = { key: "nums", fetch };

    render(<Harness resource={resource} />);

    await waitFor(() => expect(screen.getByTestId("a-state")).toHaveTextContent("loaded"));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("a-data")).toHaveTextContent("[1,2]");

    // Un segundo consumidor del mismo recurso usa la caché y no vuelve a pedir.
    fireEvent.click(screen.getByText("mount-b"));
    expect(screen.getByTestId("b-data")).toHaveTextContent("[1,2]");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("dos consumidores montados a la vez comparten una sola petición", async () => {
    const fetch = vi.fn().mockResolvedValue([7]);
    const resource: Resource<number[]> = { key: "shared", fetch };

    render(
      <AppDataProvider>
        <Consumer resource={resource} label="a" />
        <Consumer resource={resource} label="b" />
      </AppDataProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("b-data")).toHaveTextContent("[7]"));
    expect(screen.getByTestId("a-data")).toHaveTextContent("[7]");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("refresh vuelve a pedir los datos", async () => {
    const fetch = vi.fn().mockResolvedValueOnce([1]).mockResolvedValueOnce([1, 2, 3]);
    const resource: Resource<number[]> = { key: "refresh", fetch };

    render(<Harness resource={resource} />);
    await waitFor(() => expect(screen.getByTestId("a-data")).toHaveTextContent("[1]"));

    fireEvent.click(screen.getByText("a-refresh"));
    await waitFor(() => expect(screen.getByTestId("a-data")).toHaveTextContent("[1,2,3]"));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("setData actualiza la caché en memoria sin llamar a fetch", async () => {
    const fetch = vi.fn().mockResolvedValue([1]);
    const resource: Resource<number[]> = { key: "mutate", fetch };

    render(<Harness resource={resource} />);
    await waitFor(() => expect(screen.getByTestId("a-data")).toHaveTextContent("[1]"));

    fireEvent.click(screen.getByText("a-set"));
    expect(screen.getByTestId("a-data")).toHaveTextContent("[9]");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
