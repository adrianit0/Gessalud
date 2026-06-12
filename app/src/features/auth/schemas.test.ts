import { describe, expect, it } from "vitest";
import { fieldErrors, loginSchema, registerSchema } from "./schemas";

describe("loginSchema", () => {
  it("accepts valid credentials", () => {
    const result = loginSchema.safeParse({
      email: "persona@ejemplo.com",
      password: "secreta-123",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid email with a Spanish message", () => {
    const result = loginSchema.safeParse({ email: "no-es-email", password: "x" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldErrors(result.error).email).toBe("Introduce un email válido");
    }
  });

  it("rejects an empty password", () => {
    const result = loginSchema.safeParse({ email: "persona@ejemplo.com", password: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldErrors(result.error).password).toBe("La contraseña es obligatoria");
    }
  });
});

describe("registerSchema", () => {
  const valid = {
    email: "persona@ejemplo.com",
    password: "contraseña-larga",
    name: "Nombre Ficticio",
    username: "usuario_1",
  };

  it("accepts a valid registration", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects a short password", () => {
    const result = registerSchema.safeParse({ ...valid, password: "corta" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldErrors(result.error).password).toMatch(/al menos 8/);
    }
  });

  it("rejects a username with invalid characters", () => {
    const result = registerSchema.safeParse({ ...valid, username: "usuario con espacios" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(fieldErrors(result.error).username).toBe("Solo letras, números y guion bajo");
    }
  });

  it("trims name and username", () => {
    const result = registerSchema.safeParse({ ...valid, name: "  Nombre  ", username: " user_1 " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Nombre");
      expect(result.data.username).toBe("user_1");
    }
  });
});

describe("fieldErrors", () => {
  it("keeps only the first message per field", () => {
    const result = registerSchema.safeParse({
      email: "mal",
      password: "",
      name: "",
      username: "!",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = fieldErrors(result.error);
      for (const value of Object.values(errors)) {
        expect(typeof value).toBe("string");
      }
      expect(Object.keys(errors)).toEqual(
        expect.arrayContaining(["email", "password", "name", "username"]),
      );
    }
  });
});
