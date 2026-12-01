import { FormEvent, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth";
import { ErrorMsg, Icon } from "../ui";

export default function Login() {
  const { user, login, completeMfa } = useAuth();
  const [id, setId] = useState("");
  const [pwd, setPwd] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      if (challenge) {
        await completeMfa(challenge, code);
      } else {
        const pending = await login(id, pwd);
        if (pending) setChallenge(pending);
      }
    } catch {
      setErr("Connexion impossible. Vérifiez vos identifiants et réessayez.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-screen">
      <section className="login-aside">
        <div className="login-brand"><span className="brand-mark"><Icon name="shield" size={22} /></span><span><strong>Registre AZ</strong><small>Gestion sécurisée</small></span></div>
        <div className="login-message">
          <span className="eyebrow">UN ESPACE, VOTRE PÉRIMÈTRE</span>
          <h1>Le renseignement,<br />en toute maîtrise.</h1>
          <p>Un espace de travail confidentiel pour consulter, organiser et valider les informations de votre périmètre.</p>
        </div>
        <div className="login-aside-footer"><Icon name="shield" size={17} /> Accès contrôlé et consultations journalisées</div>
        <div className="login-decoration" aria-hidden="true" />
      </section>
      <section className="login-main">
        <form onSubmit={submit} className="login-form">
          <div className="login-mobile-brand"><span className="brand-mark"><Icon name="shield" size={22} /></span><strong>Registre AZ</strong></div>
          <span className="eyebrow">BIENVENUE</span>
          <h2>Connectez-vous</h2>
          <p className="login-subtitle">Saisissez vos identifiants professionnels pour accéder à votre espace.</p>
          <div className="login-fields">
            {!challenge && <>
              <div><label className="label" htmlFor="login-id">Identifiant</label><input id="login-id" className="input" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" required autoFocus /></div>
              <div>
                <label className="label" htmlFor="login-password">Mot de passe</label>
                <div className="password-field">
                  <input id="login-password" className="input" type={showPassword ? "text" : "password"} value={pwd} onChange={(e) => setPwd(e.target.value)} autoComplete="current-password" required />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    aria-pressed={showPassword}
                  >
                    <Icon name={showPassword ? "eye-off" : "eye"} size={18} />
                  </button>
                </div>
              </div>
            </>}
            {challenge && <div>
              <label className="label" htmlFor="login-mfa">Code de votre application MFA</label>
              <input id="login-mfa" className="input" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" required autoFocus />
            </div>}
          </div>
          <ErrorMsg msg={err} />
          <button className="button button-primary login-submit" disabled={busy}>{busy ? "Connexion…" : challenge ? "Vérifier le code" : "Se connecter"}<Icon name="arrow" size={18} /></button>
          <p className="login-footnote"><Icon name="shield" size={15} /> Votre session est chiffrée et sécurisée.</p>
        </form>
      </section>
    </main>
  );
}
