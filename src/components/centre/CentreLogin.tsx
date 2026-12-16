"use client";

// The centre PC's login screen, using the same Telegram login as the website
// (big QR, never opens Telegram on the PC). Replaces LoginScreen in CentreFlow.
import { TelegramLogin, type LoginActions } from "@/components/auth/TelegramLogin";
import { CentrePage } from "./CentreScreens";

export function CentreLogin({ actions, onDone }: { actions: LoginActions; onDone: () => void }) {
  return (
    <CentrePage>
      <div className="flex justify-center">
        <TelegramLogin
          actions={actions}
          size="lg"
          title="Log in with Telegram"
          intro="Scan the code with your phone. No password."
          onDone={() => onDone()}
        />
      </div>
    </CentrePage>
  );
}
