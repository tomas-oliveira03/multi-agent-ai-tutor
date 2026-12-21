import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { isAuthenticated } from "../lib/auth";

const API_BASE_URL = "http://localhost:3001";

export default function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (isAuthenticated()) {
    return <Navigate to="/chats" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !password || !confirmPassword || !dateOfBirth || isSubmitting) return;
    if (password !== confirmPassword) {
      setErrorMessage("As palavras-passe não coincidem.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          name: name.trim(),
          dateOfBirth,
        }),
      });

      if (response.status === 201) {
        navigate("/login", { replace: true });
        return;
      }

      if (response.status === 409) {
        setErrorMessage("Já existe uma conta com este email.");
        return;
      }

      setErrorMessage("Não foi possível criar a conta com os dados fornecidos.");
    } catch {
      setErrorMessage("Erro de ligação. Confirme se o servidor está em execução.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="app-shell h-dvh w-full overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto flex min-h-full w-full max-w-[1600px] items-start justify-center md:items-center">
        <div className="soft-panel w-full max-w-xl rounded-3xl p-7 sm:p-10">
          <div className="mb-8">
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-200/90">Criar conta</p>
            <h1 className="font-display mt-3 text-4xl font-bold text-slate-100 sm:text-5xl">
              Junte-se à
              <span className="brand-text"> TutorApp</span>
            </h1>
            <p className="mt-4 text-sm leading-7 text-slate-400">
              Crie a sua conta para começar sessões de estudo estruturadas com o seu tutor de IA.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Nome</span>
              <div className="field-shell rounded-xl px-4 py-3">
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Maria Silva"
                  autoComplete="name"
                  required
                  className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Email</span>
              <div className="field-shell rounded-xl px-4 py-3">
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nome@exemplo.pt"
                  autoComplete="email"
                  required
                  className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Palavra-passe</span>
              <div className="field-shell rounded-xl px-4 py-3">
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Crie uma palavra-passe"
                  autoComplete="new-password"
                  required
                  className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Confirmar palavra-passe</span>
              <div className="field-shell rounded-xl px-4 py-3">
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Repita a sua palavra-passe"
                  autoComplete="new-password"
                  required
                  className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 outline-none"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm text-slate-300">Data de nascimento</span>
              <div className="field-shell rounded-xl px-4 py-3">
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(event) => setDateOfBirth(event.target.value)}
                  required
                  className="w-full bg-transparent text-sm text-slate-100 outline-none"
                />
              </div>
            </label>

            {errorMessage && (
              <p className="rounded-xl border border-rose-300/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="accent-button inline-flex w-full items-center justify-center rounded-xl px-5 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "A criar conta..." : "Criar conta"}
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-400">
            Já tem conta?{" "}
            <Link to="/login" className="font-medium text-cyan-200 hover:text-cyan-100">
              Iniciar sessão
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
