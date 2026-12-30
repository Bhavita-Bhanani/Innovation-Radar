import { useState } from "react";
import { EDITORIAL_IMAGES } from "../lib/newsletterRenderer";

interface GoogleSignInButtonProps {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}

export function GoogleSignInButton({
  onClick,
  disabled = false,
  label = "Sign in with Google",
}: GoogleSignInButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-11 items-center gap-3 whitespace-nowrap border border-[#747775] bg-white px-5 text-sm font-medium text-[#1f1f1f] transition-colors hover:border-[#141413] hover:bg-[#f6f6f4] disabled:cursor-not-allowed disabled:opacity-60"
    >
      <svg
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        className="h-5 w-5 shrink-0"
        aria-hidden="true"
      >
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
        <path fill="none" d="M0 0h48v48H0z" />
      </svg>
      <span>{disabled ? "Signing in..." : label}</span>
    </button>
  );
}

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
}: SignedOutLandingProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-white text-[#141413]">
      <header className="border-b border-[#e4e4e0]">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-8 px-6 py-4">
          <span className="whitespace-nowrap font-serif text-xl font-bold tracking-tight text-[#141413]">
            Innovation Radar
          </span>
          <span className="whitespace-nowrap text-xs text-[#71716a]">
            Gmail Newsletter Studio
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-6 py-16 lg:py-24">
        <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium tracking-wider text-[#71716a]">
              Cross-Industry Innovation Briefings · Powered by Gmail
            </p>
            <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.12] tracking-tight text-[#141413] lg:text-[50px]">
              Connect Gmail to research, compose, and dispatch newsletters.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#52524e]">
              Sign in with Google to authorize sending newsletters directly from
              your Gmail account in private BCC batches. You can also connect
              the built-in Google Apps Script companion anytime for persistent
              PropertiesService storage and daily automated runs.
            </p>

            <div className="mt-8 space-y-4">
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isSigningIn}
                label="Sign in with Google"
              />
              {notice && (
                <p role="alert" className="text-sm font-medium text-[#991b1b]">
                  {notice}
                </p>
              )}
              <p className="text-xs leading-relaxed text-[#71716a]">
                Requests only permission to send emails on your behalf through
                Gmail. Innovation Radar never reads your inbox or stores your
                access token in browser storage.
              </p>
            </div>
          </div>

          <div className="relative min-h-[340px] overflow-hidden bg-[#f6f6f4] lg:col-span-6">
            {!imgFailed ? (
              <img
                src={EDITORIAL_IMAGES.hero}
                alt="Research atrium representing Innovation Radar editorial studio"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover lg:absolute lg:inset-0"
              />
            ) : (
              <div className="flex h-full min-h-[340px] items-center justify-center p-8">
                <p className="font-serif text-2xl text-[#141413]">
                  Innovation Radar
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
