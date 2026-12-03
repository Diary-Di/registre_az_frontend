import { FormEvent, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { Icon } from "./ui";

interface MfaDialogProps {
  active: boolean;
  onClose(): void;
  onEnabled(): void;
}

export default function MfaDialog({ active, onClose, onEnabled }: MfaDialogProps) {
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const codeInputRef = useRef<HTMLInputElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    (secret ? codeInputRef : closeButtonRef).current?.focus();
  }, [secret]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const beginSetup = async () => {
    setMessage(null);
    setBusy(true);
    try {
      const setup = await api<{ secret: string }>("/auth/mfa/setup/", { method: "POST" });
      setSecret(setup.secret);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Une erreur inattendue est survenue.");
    } finally {
      setBusy(false);
    }
  };

  const confirmSetup = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await api("/auth/mfa/confirm/", {
        method: "POST",
        json: { secret, code },
      });
      onEnabled();
      setSecret("");
      setMessage("MFA activé. Utilisez votre application d’authentification à chaque connexion.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Une erreur inattendue est survenue.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mfa-modal-backdrop" onClick={onClose}>
      <section
        className="mfa-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mfa-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mfa-modal-heading">
          <span className="mfa-modal-icon"><Icon name="shield" size={21} /></span>
          <div>
            <span className="eyebrow">SÉCURITÉ DU COMPTE</span>
            <h2 id="mfa-dialog-title">Authentification multifacteur</h2>
          </div>
          <button ref={closeButtonRef} type="button" className="mfa-modal-close" onClick={onClose} aria-label="Fermer">
            ×
          </button>
        </div>
        {active ? (
          <div className="mfa-modal-content">
            <p className="mfa-enabled-status"><Icon name="shield" size={17} /> L’authentification multifacteur est activée.</p>
            <p>Votre compte est protégé par un code généré par votre application d’authentification à chaque connexion.</p>
          </div>
        ) : (
          <div className="mfa-modal-content">
            <p>Ajoutez une protection supplémentaire à votre compte avec un code temporaire généré par une application d’authentification.</p>
            {!secret ? (
              <ol className="mfa-steps">
                <li>Préparez votre application d’authentification (TOTP).</li>
                <li>Affichez la clé de configuration et ajoutez-la à l’application.</li>
                <li>Saisissez le code à 6 chiffres pour activer la protection.</li>
              </ol>
            ) : (
              <form onSubmit={confirmSetup} className="mfa-setup-form">
                <p>Ajoutez cette clé à votre application :</p>
                <code className="mfa-secret">{secret}</code>
                <label className="label" htmlFor="mfa-setup-code">Code généré par l’application</label>
                <input
                  ref={codeInputRef}
                  id="mfa-setup-code"
                  className="input"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  required
                />
                <button className="button button-primary" disabled={busy}>
                  {busy ? "Vérification…" : "Confirmer le MFA"}
                </button>
              </form>
            )}
          </div>
        )}
        {message && <p className="mfa-modal-message" role="status">{message}</p>}
        {!active && !secret && (
          <div className="mfa-modal-actions">
            <button type="button" className="button button-secondary" onClick={onClose}>Plus tard</button>
            <button type="button" className="button button-primary" onClick={() => void beginSetup()} disabled={busy}>
              {busy ? "Préparation…" : "Commencer la configuration"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
