"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormField } from "@/components/form-field";
import { AuthApiError, register } from "@/features/auth/api";
import { fieldErrors, registerSchema } from "@/features/auth/schemas";

export default function RegisterPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Email confirmation is enabled (ADR-003): the edge function returns no
  // session on sign-up, so we show a "check your email" notice instead.
  const [needsEmailConfirmation, setNeedsEmailConfirmation] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = registerSchema.safeParse({ email, password, name, username });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    try {
      const { session } = await register(parsed.data);
      if (session) {
        router.replace("/");
      } else {
        setNeedsEmailConfirmation(true);
      }
    } catch (error) {
      if (error instanceof AuthApiError) {
        if (error.isNetworkError) {
          setFormError("No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.");
        } else {
          // The edge function returns 400 with a descriptive message
          // (e.g. already-registered email or username in use).
          setFormError(error.message);
        }
      } else {
        setFormError("No se pudo crear la cuenta. Inténtalo de nuevo más tarde.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (needsEmailConfirmation) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-semibold">Revisa tu correo</h1>
        <p className="text-sm text-muted">
          Te hemos enviado un enlace de confirmación a <strong>{email}</strong>. Confirma tu cuenta
          y después inicia sesión.
        </p>
        <Link href="/login" className="text-sm font-medium underline">
          Ir a iniciar sesión
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <header className="flex flex-col gap-1 text-center">
        <h1 className="text-2xl font-semibold">Crear cuenta</h1>
        <p className="text-sm text-muted">Tu espacio privado de salud y hábitos</p>
      </header>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormField
          id="name"
          label="Nombre"
          value={name}
          onChange={setName}
          error={errors.name}
          autoComplete="name"
        />
        <FormField
          id="username"
          label="Nombre de usuario"
          value={username}
          onChange={setUsername}
          error={errors.username}
          autoComplete="username"
        />
        <FormField
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          error={errors.email}
          autoComplete="email"
          inputMode="email"
        />
        <FormField
          id="password"
          label="Contraseña"
          type="password"
          value={password}
          onChange={setPassword}
          error={errors.password}
          autoComplete="new-password"
        />

        {formError ? (
          <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm text-danger">
            {formError}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-11 rounded-lg bg-primary px-6 text-sm font-medium text-white active:bg-primary-strong disabled:opacity-50"
        >
          {isSubmitting ? "Creando cuenta…" : "Crear cuenta"}
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-medium text-accent underline">
          Inicia sesión
        </Link>
      </p>
    </main>
  );
}
