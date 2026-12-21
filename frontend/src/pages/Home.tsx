import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { isAuthenticated } from "../lib/auth";

const HERO_WORDS = ["moderna", "limpa", "precisa"] as const;
const TYPING_DELAY_MS = 125;
const DELETING_DELAY_MS = 80;
const WORD_HOLD_DELAY_MS = 2000;
const WORD_RESET_DELAY_MS = 220;

export default function Home() {
  const authenticated = isAuthenticated();
  const [wordIndex, setWordIndex] = useState(0);
  const [displayedWord, setDisplayedWord] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentWord = HERO_WORDS[wordIndex];
    const hasCompletedWord = displayedWord === currentWord;
    const hasClearedWord = displayedWord.length === 0;

    const timeout = window.setTimeout(() => {
      if (!isDeleting) {
        if (hasCompletedWord) {
          setIsDeleting(true);
          return;
        }

        setDisplayedWord(currentWord.slice(0, displayedWord.length + 1));
        return;
      }

      if (!hasClearedWord) {
        setDisplayedWord(currentWord.slice(0, displayedWord.length - 1));
        return;
      }

      setIsDeleting(false);
      setWordIndex((currentIndex) => (currentIndex + 1) % HERO_WORDS.length);
    }, !isDeleting && hasCompletedWord
      ? WORD_HOLD_DELAY_MS
      : isDeleting && hasClearedWord
        ? WORD_RESET_DELAY_MS
        : isDeleting
          ? DELETING_DELAY_MS
          : TYPING_DELAY_MS);

    return () => window.clearTimeout(timeout);
  }, [displayedWord, isDeleting, wordIndex]);

  return (
    <div className="app-shell h-dvh w-full overflow-hidden">
      <div className="mx-auto flex h-full w-full max-w-[1600px] flex-col px-4 py-4 sm:px-6 sm:py-6 md:px-8 lg:px-12 lg:py-8 2xl:px-14">
        <header className="flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-300 to-teal-400 flex items-center justify-center text-slate-900 font-bold">
              T
            </div>
            <div>
              <p className="font-display text-lg font-bold brand-text">TutorApp</p>
              <p className="text-xs text-slate-500">Espaço profissional de aprendizagem</p>
            </div>
          </div>
          <div className="ml-4 flex shrink-0 items-center gap-3">
            {!authenticated && (
              <Link
                to="/login"
                className="ghost-button rounded-xl px-5 py-3 text-sm font-medium leading-none"
              >
                Iniciar sessão
              </Link>
            )}
            <Link
              to={authenticated ? "/chats" : "/register"}
              className="accent-button rounded-xl px-5 py-3 text-sm font-medium leading-none"
            >
              {authenticated ? "Abrir espaço de trabalho" : "Criar conta"}
            </Link>
          </div>
        </header>

        <main className="relative grid flex-1 items-center gap-6 py-6 sm:gap-8 sm:py-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,520px)] lg:gap-10">
          <div>
            <p className="mb-5 text-sm uppercase tracking-[0.2em] text-cyan-200/90">
              Criado para sessões de estudo de alto desempenho
            </p>
            <h1 className="font-display max-w-4xl text-5xl font-bold leading-[1.04] text-slate-100 sm:text-6xl lg:text-7xl">
              Aprenda mais depressa com uma interface
              {" "}
              <span className="brand-text inline-grid min-w-[8ch] align-baseline">
                <span className="invisible col-start-1 row-start-1">moderna</span>
                <span className="col-start-1 row-start-1 whitespace-nowrap">
                  {displayedWord}
                  <span className="ml-1 inline-block h-[0.95em] w-[0.08em] animate-pulse rounded-full bg-cyan-200 align-[-0.08em]" />
                </span>
              </span>
            </h1>
            <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300">
              Obtenha explicações imediatas, mantenha o contexto entre perguntas e trabalhe num ambiente focado, tão rigoroso como o trabalho que faz nele.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Link
                to={authenticated ? "/chats" : "/login"}
                className="accent-button inline-flex items-center gap-3 rounded-xl px-8 py-4 text-base leading-none"
              >
                {authenticated ? "Entrar no espaço de trabalho" : "Inicie sessão para continuar"}
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </Link>
            </div>
            <div className="mt-12 flex flex-wrap gap-7 text-sm text-slate-400">
              <div>
                <p className="font-display text-3xl text-cyan-200">24/7</p>
                <p>Apoio permanente</p>
              </div>
              <div>
                <p className="font-display text-3xl text-teal-200">&lt;5s</p>
                <p>Respostas rápidas</p>
              </div>
              <div>
                <p className="font-display text-3xl text-sky-200">Foco</p>
                <p>Interface com poucas distrações</p>
              </div>
            </div>
          </div>

          <aside className="w-full px-1 sm:px-2 lg:px-4">
            <div className="mx-auto grid w-full max-w-[520px] gap-4">
              <div className="soft-panel rounded-3xl p-5 sm:p-6 lg:p-7">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Porque funciona melhor</p>
                <h3 className="mt-3 font-display text-2xl text-slate-100">Um espaço de trabalho, não apenas mais uma caixa de chat.</h3>
                <p className="mt-3 text-sm leading-7 text-slate-400">
                  Pensado para sessões de estudo longas, com estrutura, clareza e contexto consistente.
                </p>
              </div>

              <div className="soft-panel rounded-3xl p-5 sm:p-6 lg:p-7">
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-1 h-2.5 w-2.5 rounded-full bg-cyan-300" />
                    <p className="text-sm text-slate-300">Contexto inteligente em todas as perguntas de seguimento</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-1 h-2.5 w-2.5 rounded-full bg-teal-300" />
                    <p className="text-sm text-slate-300">Hierarquia visual clara para leitura mais rápida</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="mt-1 h-2.5 w-2.5 rounded-full bg-sky-300" />
                    <p className="text-sm text-slate-300">Desempenho fiável mesmo com utilização intensiva</p>
                  </div>
                </div>
              </div>

              <div className="soft-panel rounded-3xl p-5 sm:p-6 lg:p-7">
                <p className="font-display text-3xl text-cyan-200">Fluxo de trabalho fiável</p>
                <p className="mt-2 text-sm text-slate-400">
                  Comece com uma pergunta, itere rapidamente e mantenha cada conclusão organizada no mesmo lugar.
                </p>
              </div>
            </div>
          </aside>
        </main>
      </div>
    </div>
  );
}
