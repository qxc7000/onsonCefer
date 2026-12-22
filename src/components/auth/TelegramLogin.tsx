"use client";

// THE login, used everywhere: the centre PC, the website's /login page and the
// test pages. One component so it behaves the same in every place.
//
// Rules it keeps:
// - It never opens Telegram by itself. On a computer it shows the QR code; on a
//   phone it shows an "Open Telegram" button. Either can switch to the other.
// - Every moment has words on screen and a way forward. No blank or grey state.
// - It notices the login from three directions: polling every 2 s, the moment
//   the tab comes back to the foreground, and a restore from the back/forward
//   cache. A phone that froze the page while you were in Telegram still lands.
// - Codes expire after 2 minutes and are replaced on their own.
//
// The bot side: /start <token> marks the token SEEN and asks
// "Log in to CeferMock on …?" [Yes, log me in] [No]. Yes → CONFIRMED, No → DECLINED.
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Loader2, QrCode, RefreshCw, Send, Smartphone } from "lucide-react";
import { buttonClass, cx } from "@/components/ui/button-styles";
// The states themselves are defined once, beside the rules that move a
// code between them, so the screen and the server cannot disagree.
import type { LoginStatus } from "@/lib/auth/login-token";
import { useT } from "@/lib/i18n/client";

export type { LoginStatus };

export type LoginActions = {
  /** A new one-time token and its t.me deep link. Throw Error("not-configured") when the bot has no token. */
  startLogin: () => Promise<{ token: string; url: string; expiresAt: number }>;
  /**
   * Where the token stands. On "confirmed" the server has already set the
   * session cookie for this browser and returns who logged in.
   */
  pollLogin: (token: string) => Promise<{ status: LoginStatus; name?: string }>;
};

type View = "qr" | "button";

function isPhone() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(pointer: coarse)").matches && window.matchMedia("(max-width: 900px)").matches;
}

export function TelegramLogin({
  actions,
  size = "md",
  title,
  intro,
  onDone,
}: {
  actions: LoginActions;
  /** "lg" on the centre PC: a big QR that can be scanned from a step away. */
  size?: "md" | "lg";
  title?: string;
  intro?: string;
  /** Called once after a confirmed login (navigate or refresh here). */
  onDone: (name?: string) => void;
}) {
  const t = useT();
  const heading = title ?? t.login.title;
  const lead = intro ?? t.login.intro;
  const [code, setCode] = useState<{ token: string; url: string; expiresAt: number } | null>(null);
  const [status, setStatus] = useState<LoginStatus>("pending");
  const [name, setName] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  /**
   * They pressed No in Telegram.
   *
   * Separate from `status`, which a new code resets: the screen owes them
   * an explanation of what just happened *and* a code that works, and the
   * refused one cannot be used again.
   */
  const [cancelled, setCancelled] = useState(false);
  const [view, setView] = useState<View>("qr");
  const [now, setNow] = useState(() => Date.now());
  const done = useRef(false);
  const busy = useRef(false);

  /*
   * The callers are held in a ref, not in the dependency lists below.
   *
   * A page that re-renders hands down a fresh `actions` object and a fresh
   * `onDone`, and if the effects watched those, every re-render would
   * throw the current code away and ask for another one — a screen that
   * says "Making a code…" for ever and never settles. The behaviour must
   * not depend on how the parent happens to build its props.
   */
  const api = useRef({ actions, onDone });
  useEffect(() => {
    api.current = { actions, onDone };
  });

  // Choose the starting view from the device, once, in the browser.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the device once on mount
    if (isPhone() && size !== "lg") setView("button");
  }, [size]);

  const fresh = useCallback(async () => {
    setError(null);
    setStatus("pending");
    setCode(null);
    try {
      setCode(await api.current.actions.startLogin());
    } catch (e) {
      setError(
        e instanceof Error && e.message === "not-configured"
          ? t.login.notSetUp
          : t.login.noCode,
      );
    }
    // The two messages are read from the dictionary at the moment of
    // failure. They are deliberately not dependencies: a language switch
    // would otherwise rebuild `fresh`, which throws the current code away
    // and asks Telegram for another one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the first code, when the screen appears
    void fresh();
  }, [fresh]);

  // A visible countdown, and a new code when this one runs out.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a code that ran out is replaced by itself, which is the request fresh() makes; clearing the dead one first is the setState the rule sees
    if (code && now > code.expiresAt && status !== "confirmed") void fresh();
  }, [now, code, status, fresh]);

  const check = useCallback(async () => {
    if (!code || done.current || busy.current) return;
    busy.current = true;
    try {
      const r = await api.current.actions.pollLogin(code.token);
      if (done.current) return;
      setStatus(r.status);
      if (r.status === "confirmed") {
        done.current = true;
        setName(r.name);
        // Let "Logged in" show for a moment, then move on.
        setTimeout(() => api.current.onDone(r.name), 700);
      } else if (r.status === "expired") {
        void fresh();
      } else if (r.status === "declined") {
        // The refused code is burnt. Saying "here's a new code" while
        // leaving the dead one on screen is how somebody scans twice and
        // gets nowhere.
        setCancelled(true);
        void fresh();
      }
    } catch {
      // A dropped request is not a failure; the next tick tries again.
    } finally {
      busy.current = false;
    }
  }, [code, fresh]);

  // Poll every 2 s, and immediately whenever the page comes back.
  useEffect(() => {
    if (!code) return;
    const id = setInterval(() => void check(), 2000);
    const wake = () => {
      if (document.visibilityState === "visible") void check();
    };
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) void check();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("pageshow", restored);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
      window.removeEventListener("pageshow", restored);
    };
  }, [code, check]);

  const left = code ? Math.max(0, Math.ceil((code.expiresAt - now) / 1000)) : 0;
  const big = size === "lg";
  // Three seconds after a confirmed login the page should have moved on.
  // If it has not, the student gets a button rather than a tick they can
  // do nothing with.
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (status !== "confirmed") return;
    const id = setTimeout(() => setStuck(true), 3000);
    return () => clearTimeout(id);
  }, [status]);

  /* ---------------- what the person sees ---------------- */

  if (status === "confirmed") {
    return (
      <Shell big={big} title={t.login.loggedIn} intro={name ? t.login.welcome(name) : t.login.oneMoment}>
        <div className="grid place-items-center py-8">
          <span className="ui-rise grid size-14 place-items-center rounded-full bg-blue-600 text-white shadow-[0_8px_20px_-6px_rgb(37_99_235/0.6)]">
            <Check className="size-7" strokeWidth={2.5} />
          </span>
        </div>
        {/* A way on, in case whatever onDone does never arrives. No screen
            in this app is allowed to be a dead end. */}
        {stuck ? (
          <button type="button" onClick={() => api.current.onDone(name)} className={buttonClass("primary", "md", "w-full")}>
            {t.login.continue}
          </button>
        ) : null}
      </Shell>
    );
  }

  return (
    <Shell big={big} title={heading} intro={lead}>
      {error ? (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-inset ring-red-600/15">
          {error}
          <button type="button" onClick={() => void fresh()} className={buttonClass("outline", "md", "mt-3 w-full")}>
            <RefreshCw />
            {t.common.tryAgain}
          </button>
        </div>
      ) : status === "seen" ? (
        // The bot has the code and is asking "Log in?" in Telegram.
        <div className="py-2 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-600/15">
            <Smartphone className="size-6" />
          </span>
          <p className="mt-4 text-[17px] font-semibold text-zinc-950">{t.login.checkTelegram}</p>
          <p className="mt-1 text-sm text-zinc-500">{t.login.tapYes}</p>
          <p className="mt-5 inline-flex items-center gap-2 text-[13px] text-zinc-400">
            <Loader2 className="size-3.5 animate-spin" />
            {t.login.waiting}
          </p>
        </div>
      ) : (
        <>
          {cancelled ? (
            <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-inset ring-amber-600/20">
              {t.login.cancelled}
            </p>
          ) : null}

          {view === "qr" ? (
            <div className="flex flex-col items-center">
              <div
                className={cx(
                  "relative grid place-items-center rounded-2xl bg-white p-3 ring-1 ring-zinc-950/10",
                  big ? "size-64" : "size-48",
                )}
              >
                {code ? (
                  <QRCodeSVG value={code.url} size={512} level="M" className="size-full" />
                ) : (
                  <Loader2 className="size-6 animate-spin text-zinc-300" />
                )}
              </div>
              {/* Only on the centre PC. On /login the three LoginHelp
                  pictures under the card say the same thing with pictures,
                  and one instruction twice on one screen is one too many. */}
              {big ? (
                <ol className="mt-5 w-full max-w-xs space-y-1.5 text-[14px] text-zinc-600">
                  {[t.login.step1, t.login.tapStartThenYes].map((step, i) => (
                    <li key={step}>
                      <b className="font-semibold text-zinc-900">{i + 1}.</b> {step}
                    </li>
                  ))}
                </ol>
              ) : null}
              {/* Centre PCs have no Telegram, so there is nothing to open
                  on them — but every screen needs a button, and a code
                  that looks stuck is the one thing a candidate wants to
                  be able to do something about. */}
              {big ? (
                <button type="button" onClick={() => void fresh()} className={buttonClass("outline", "md", "mt-5")}>
                  <RefreshCw />
                  {t.login.newCode}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setView("button")}
                  className="mt-4 text-[13px] font-medium text-zinc-500 underline-offset-4 hover:text-zinc-900 hover:underline"
                >
                  {t.login.openHere}
                </button>
              )}
            </div>
          ) : (
            <div>
              <a
                href={code?.url}
                target="_blank"
                rel="noreferrer"
                aria-disabled={!code}
                className={buttonClass("primary", "xl", cx("w-full", !code && "pointer-events-none opacity-50"))}
              >
                <Send />
                {t.login.openTelegram}
              </a>
              <p className="mt-3 text-center text-[13px] leading-relaxed text-zinc-500">{t.login.thenStart}</p>
              <button
                type="button"
                onClick={() => setView("qr")}
                className="mx-auto mt-4 flex items-center gap-1.5 text-[13px] font-medium text-zinc-500 underline-offset-4 hover:text-zinc-900 hover:underline"
              >
                <QrCode className="size-3.5" />
                {t.login.showQr}
              </button>
            </div>
          )}

          <p className="mt-5 flex items-center justify-center gap-2 text-[12px] tabular-nums text-zinc-400">
            {code ? (
              <>
                <span className="size-1.5 animate-pulse rounded-full bg-blue-500" />
                {t.login.newCodeIn(left)}
              </>
            ) : (
              t.login.making
            )}
          </p>
        </>
      )}
    </Shell>
  );
}

function Shell({ big, title, intro, children }: { big: boolean; title: string; intro: string; children: ReactNode }) {
  return (
    <div
      className={cx(
        "w-full rounded-2xl bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04),0_12px_32px_-12px_rgb(15_23_42/0.12)] ring-1 ring-zinc-950/[0.08]",
        big ? "max-w-md p-8" : "max-w-sm p-6",
      )}
    >
      <p className={cx("font-semibold tracking-[-0.02em] text-zinc-950", big ? "text-2xl" : "text-[19px]")}>{title}</p>
      <p className="mt-1 text-sm leading-relaxed text-zinc-500">{intro}</p>
      <div className="mt-6">{children}</div>
    </div>
  );
}
