import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LoginPage from "./page";
import { AuthApiError, login } from "@/features/auth/api";

const replace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

vi.mock("@/features/auth/session-provider", () => ({
  useSession: () => ({ session: null, isLoading: false }),
}));

vi.mock("@/features/auth/api", () => {
  class AuthApiError extends Error {
    constructor(
      message: string,
      readonly status?: number,
      readonly isNetworkError = false,
    ) {
      super(message);
      this.name = "AuthApiError";
    }
  }
  return { AuthApiError, login: vi.fn(), register: vi.fn(), logout: vi.fn() };
});

const loginMock = vi.mocked(login);

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows field errors and does not call the API when submitting empty", async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    expect(await screen.findByText("Introduce un email válido")).toBeInTheDocument();
    expect(screen.getByText("La contraseña es obligatoria")).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it("submits valid credentials and redirects on success", async () => {
    loginMock.mockResolvedValueOnce({ session: null });
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText("Email"), "persona@ejemplo.com");
    await user.type(screen.getByLabelText("Contraseña"), "secreta-123");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith({
        email: "persona@ejemplo.com",
        password: "secreta-123",
      });
      expect(replace).toHaveBeenCalledWith("/");
    });
  });

  it("shows a credentials message on 401 without losing the typed email", async () => {
    loginMock.mockRejectedValueOnce(new AuthApiError("Invalid login credentials", 401));
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText("Email"), "persona@ejemplo.com");
    await user.type(screen.getByLabelText("Contraseña"), "incorrecta");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email o contraseña incorrectos.");
    expect(screen.getByLabelText("Email")).toHaveValue("persona@ejemplo.com");
  });

  it("shows a network message when the request cannot reach the server", async () => {
    loginMock.mockRejectedValueOnce(new AuthApiError("fetch failed", undefined, true));
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText("Email"), "persona@ejemplo.com");
    await user.type(screen.getByLabelText("Contraseña"), "secreta-123");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.",
    );
  });
});
