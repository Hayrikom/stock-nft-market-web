"use client";

import { useCallback, useEffect, useState } from "react";
import { useConnection, useSignMessage } from "wagmi";
import { apiGet, apiPost, walletErrorText } from "../../lib/studio/client";
import type { Session } from "../../lib/studio/client";

// Studio giris durumu: sunucudaki oturum + baglanan cuzdan. Hem kullanici hem yonetici ekrani kullanir.
export function useStudioAuth() {
  const connection = useConnection();
  const { mutateAsync: signMessageAsync } = useSignMessage();

  // session === null: henuz yukleniyor
  const [session, setSession] = useState<Session | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const result = await apiGet<Session>("/api/studio/me");
    setSession(result.ok ? result.data : { address: null, isAdmin: false });
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const wallet = connection.isConnected ? connection.address?.toLowerCase() ?? null : null;
  // Giris, ancak oturumdaki adres su an bagli cuzdanla ayniysa gecerli sayilir.
  const signedIn = session !== null && session.address !== null && session.address === wallet;

  async function signIn() {
    if (!connection.address) return;
    setSigningIn(true);
    setSignInError(null);
    try {
      const nonce = await apiPost<{ nonce: string; issuedAt: string; message: string }>(
        "/api/studio/nonce",
        { address: connection.address }
      );
      if (!nonce.ok) throw new Error(nonce.error);
      const signature = await signMessageAsync({ message: nonce.data.message });
      const login = await apiPost<Session>("/api/studio/login", {
        address: connection.address,
        nonce: nonce.data.nonce,
        issuedAt: nonce.data.issuedAt,
        signature,
      });
      if (!login.ok) throw new Error(login.error);
      await refresh();
    } catch (error) {
      setSignInError(walletErrorText(error));
    } finally {
      setSigningIn(false);
    }
  }

  async function signOut() {
    await apiPost("/api/studio/logout", {});
    await refresh();
  }

  return { connection, session, wallet, signedIn, signingIn, signInError, signIn, signOut };
}
