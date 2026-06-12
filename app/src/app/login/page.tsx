"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormField } from "@/components/form-field";
import { AuthApiError, login } from "@/features/auth/api";
import { fieldErrors, loginSchema } from "@/features/auth/schemas";
import { useSession } from "@/features/auth/session-provider";

export default function LoginPage() {
  const { session, isLoading } = useSession();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && session) {
      router.replace("/");
    }
  }, [isLoading, session, router]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    try {
      await login(parsed.data);
      router.replace("/");
    } catch (error) {
      if (error instanceof AuthApiError) {
        if (error.isNetworkError) {
          setFormError("No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.");
        } else if (error.status === 401 || error.status === 400) {
          setFormError("Email o contraseña incorrectos.");
        } else {
          setFormError("No se pudo iniciar sesión. Inténtalo de nuevo más tarde.");
        }
      } else {
        setFormError("No se pudo iniciar sesión. Inténtalo de nuevo más tarde.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <header className="flex flex-col gap-1 text-center">
        <h1 className="text-2xl font-semibold">Gessalud</h1>
        <p className="text-sm text-muted">Inicia sesión para continuar</p>
      </header>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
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
          autoComplete="current-password"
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
          {isSubmitting ? "Iniciando sesión…" : "Iniciar sesión"}
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        ¿No tienes cuenta?{" "}
        <Link href="/register" className="font-medium text-accent underline">
          Crear cuenta
        </Link>
      </p>
    </main>
  );
}
