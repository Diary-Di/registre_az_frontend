import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useApi } from "../hooks";
import { NIVEAUX, Compartiment, Dossier, Membre, PaginatedResponse, Renseignement, Source } from "../types";
import { ErrorMsg, Icon } from "../ui";

const NivSelect = ({ id, value, min = 0, onChange }: { id?: string; value: number; min?: number; onChange(n: number): void }) => (
  <select id={id} className="input" value={value} onChange={(e) => onChange(+e.target.value)}>
    {Object.entries(NIVEAUX).filter(([k]) => +k >= min).map(([k, v]) => <option key={k} value={k}>{k} — {v}</option>)}
  </select>
);

/* ---------- MO 01 : ouverture de dossier ---------- */
export function CaseForm() {
  const nav = useNavigate();
  const [f, setF] = useState({ titre: "", finalite: "", niveau: 1, echeance: "" });
  const { data: compartiments } = useApi<Compartiment[]>("/compartiments/");
  const { data: membres } = useApi<Membre[]>("/membres/");
  const [compartimentIds, setCompartimentIds] = useState<string[]>([]);
  const [membreIds, setMembreIds] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(null); setBusy(true);
    try {
      await api("/dossiers/", {
        method: "POST",
        json: {
          ...f,
          echeance: f.echeance || null,
          compartiments: compartimentIds,
          membres: membres?.filter((m) => membreIds.includes(String(m.id)))
            .map((m) => m.identifiant) ?? [],
        },
      });
      nav("/");
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="form-panel">
      <div className="form-heading">
        <span className="form-icon"><Icon name="folder" size={22} /></span>
        <div><span className="eyebrow">MO 01 · NOUVEAU DOSSIER</span><h1>Ouvrir un dossier</h1></div>
      </div>
      <p className="form-intro">Décrivez le sujet et sa finalité. Votre unité est automatiquement associée par le serveur à partir de votre compte.</p>
      <div className="form-fields">
        <div><label className="label" htmlFor="case-title">Sujet du dossier</label><input id="case-title" className="input" required maxLength={500} value={f.titre} onChange={(e) => set("titre", e.target.value)} placeholder="Ex. Veille régionale — secteur nord" /></div>
        <div><label className="label" htmlFor="case-purpose">Finalité</label><textarea id="case-purpose" className="input" rows={4} required value={f.finalite} onChange={(e) => set("finalite", e.target.value)} placeholder="Expliquez l'objectif opérationnel de ce dossier…" /></div>
        <div className="field-grid">
          <div><label className="label" htmlFor="case-level">Niveau initial</label><NivSelect id="case-level" value={f.niveau} onChange={(n) => set("niveau", n)} /></div>
          <div><label className="label" htmlFor="case-due">Échéance <span className="optional-label">facultatif</span></label><input id="case-due" type="date" className="input" value={f.echeance} onChange={(e) => set("echeance", e.target.value)} /></div>
        </div>
        {f.niveau >= 3 && <div>
          <label className="label" htmlFor="case-compartments">Compartiments requis</label>
          <select id="case-compartments" className="input" multiple value={compartimentIds}
            onChange={(e) => setCompartimentIds(Array.from(e.target.selectedOptions, (option) => option.value))}>
            {compartiments?.map((compartiment) => <option key={compartiment.id} value={compartiment.code}>{compartiment.code}</option>)}
          </select>
          <p className="form-intro">Niveau 3 : sélectionnez au moins un compartiment que vous détenez.</p>
        </div>}
        <div>
          <label className="label" htmlFor="case-members">Membres affectés <span className="optional-label">facultatif</span></label>
          <select id="case-members" className="input" multiple value={membreIds}
            onChange={(e) => setMembreIds(Array.from(e.target.selectedOptions, (option) => option.value))}>
            {membres?.map((membre) => <option key={membre.id} value={membre.id}>{membre.identifiant}</option>)}
          </select>
          <p className="form-intro">Seuls les comptes actifs de votre unité sont proposés.</p>
        </div>
      </div>
      {f.niveau >= 4 && <p className="error-message">L’ouverture au niveau 4 est bloquée jusqu’à la mise en place d’une approbation nominative explicite.</p>}
      <p className="security-note"><Icon name="shield" size={17} /> L’accès au dossier est contrôlé par le serveur selon votre habilitation.</p>
      <ErrorMsg msg={err} />
      <div className="form-actions"><button className="button button-primary" disabled={busy || f.niveau >= 4 || (f.niveau >= 3 && compartimentIds.length === 0)}>{busy ? "Création…" : "Créer le dossier"} <Icon name="arrow" size={17} /></button></div>
    </form>
  );
}

/* ---------- MO 02 : saisie multi-étapes ---------- */
const sha256 = async (file: File) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()))].map((b) => b.toString(16).padStart(2, "0")).join("");

export function EntryForm() {
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const { data: dossierResponse, error: dossiersError, loading: dossiersLoading } =
    useApi<PaginatedResponse<Dossier>>("/dossiers/?limit=100");
  const dossiers = dossierResponse?.results ?? [];
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ dossier_id: +(sp.get("dossier") ?? 0), titre: "", resume: "", contenu: "", type: "fait", niveau: 1, date_fait: "", zone: "",
    editeur: "", source_titre: "", url: "", publication: "", licence: "", passage: "", degre_verification: "non vérifié" });
  const [files, setFiles] = useState<File[]>([]);
  const [hashes, setHashes] = useState<string[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [createdId, setCreatedId] = useState<number | null>(null);
  const [sourceId, setSourceId] = useState<number | null>(null);
  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const dossier = dossiers?.find((d) => d.id === f.dossier_id);
  useEffect(() => {
    if (dossier && f.niveau < dossier.niveau) set("niveau", dossier.niveau);
  }, [dossier?.id, dossier?.niveau]);
  const ok1 = f.dossier_id && f.titre && f.resume && f.contenu && f.date_fait;
  const ok2 = f.source_titre && f.passage;

  const pick = async (picked: File[]) => {
    setErr(null);
    if (picked.some((fl) => fl.size > 20 * 1024 * 1024)) {
      setFiles([]);
      setHashes([]);
      setErr("Le fichier dépasse la limite de 20 Mo.");
      return;
    }
    setFiles(picked);
    try {
      setHashes(await Promise.all(picked.map(sha256)));
    } catch {
      setHashes([]);
      setErr("Impossible de calculer l’empreinte du fichier dans ce navigateur.");
    }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      let renseignementId = createdId;
      if (!renseignementId) {
        const created = await api<Renseignement>(`/dossiers/${f.dossier_id}/renseignements/`, {
          method: "POST",
          json: {
            titre: f.titre,
            resume: f.resume,
            contenu: f.contenu,
            type: f.type,
            niveau: f.niveau,
            date_fait: f.date_fait,
            zone: f.zone,
          },
        });
        renseignementId = created.id;
        setCreatedId(created.id);
      }

      let linkedSourceId = sourceId;
      if (!linkedSourceId) {
        const source = await api<Source>(`/renseignements/${renseignementId}/sources/`, {
          method: "POST",
          json: {
            titre: f.source_titre,
            passage: f.passage,
            editeur: f.editeur || null,
            url: f.url || null,
            publication: f.publication || null,
            licence: f.licence || null,
            degre_verification: f.degre_verification,
          },
        });
        linkedSourceId = source.id;
        setSourceId(source.id);
      }

      if (!files.length) throw new Error("Sélectionnez au moins une pièce justificative.");
      const dejaEnvoyes = new Set(uploadedFiles);
      for (let index = 0; index < files.length; index += 1) {
        const fichier = files[index];
        const empreinte = hashes[index];
        const cleFichier = `${fichier.name}:${fichier.size}:${fichier.lastModified}:${empreinte}`;
        if (dejaEnvoyes.has(cleFichier)) continue;
        const body = new FormData();
        body.append("fichier", fichier);
        body.append("empreinte", empreinte);
        await api(`/renseignements/${renseignementId}/sources/${linkedSourceId}/pieces/`, {
          method: "POST",
          body,
        });
        dejaEnvoyes.add(cleFichier);
        setUploadedFiles(new Set(dejaEnvoyes));
      }
      nav(`/renseignements/${renseignementId}`);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const inp = (k: keyof typeof f, label: string, type = "text") =>
    <div><label className="label" htmlFor={`entry-${k}`}>{label}</label><input id={`entry-${k}`} type={type} className="input" value={String(f[k])} onChange={(e) => set(k, e.target.value)} /></div>;

  return (
    <form onSubmit={submit} className="form-panel">
      <div className="form-heading">
        <span className="form-icon"><Icon name="file" size={22} /></span>
        <div><span className="eyebrow">MO 02 · NOUVEAU RENSEIGNEMENT</span><h1>Saisir un renseignement</h1></div>
      </div>
      <ol className="step-list">{["Le fait", "La source", "La pièce"].map((label, i) => (
        <li key={label} className={`step-item ${step === i + 1 ? "step-current" : step > i + 1 ? "step-complete" : ""}`}>
          <span className="step-number">{step > i + 1 ? "✓" : i + 1}</span><span>{label}</span>
        </li>))}</ol>

      {step === 1 && <div className="form-fields">
        <div><label className="label" htmlFor="entry-dossier">Dossier</label>
          <select id="entry-dossier" className="input" required value={f.dossier_id} onChange={(e) => { const id = +e.target.value; set("dossier_id", id); const d = dossiers?.find((x) => x.id === id); if (d && f.niveau < d.niveau) set("niveau", d.niveau); }}>
            <option value={0}>Choisir un dossier</option>{dossiers?.map((d) => <option key={d.id} value={d.id}>{d.titre}</option>)}</select></div>
        {inp("titre", "Titre")}
        <div><label className="label" htmlFor="entry-resume">Résumé du fait</label><textarea id="entry-resume" className="input" rows={4} value={f.resume} onChange={(e) => set("resume", e.target.value)} /></div>
        <div><label className="label" htmlFor="entry-content">Contenu détaillé</label><textarea id="entry-content" className="input" rows={6} value={f.contenu} onChange={(e) => set("contenu", e.target.value)} /></div>
        <div className="grid gap-3 sm:grid-cols-3">
          {inp("date_fait", "Date du fait", "date")}{inp("zone", "Zone")}
          <div><label className="label" htmlFor="entry-level">Niveau (≥ dossier)</label><NivSelect id="entry-level" value={f.niveau} min={dossier?.niveau ?? 0} onChange={(n) => set("niveau", n)} /></div>
        </div></div>}

      {step === 2 && <div className="form-fields">
        <p className="form-intro">Indiquez les références permettant de vérifier et retrouver la source.</p>
        <div className="grid gap-3 sm:grid-cols-2">{inp("editeur", "Éditeur")}{inp("source_titre", "Titre de la source")}{inp("url", "Lien (URL)", "url")}{inp("publication", "Date de publication", "date")}{inp("licence", "Licence")}
          <div><label className="label" htmlFor="entry-verification">Degré de vérification</label>
            <select id="entry-verification" className="input" value={f.degre_verification} onChange={(e) => set("degre_verification", e.target.value)}>
              <option>non vérifié</option><option>recoupé</option><option>confirmé</option></select></div></div>
        <div><label className="label" htmlFor="entry-passage">Passage cité</label><textarea id="entry-passage" className="input" rows={3} value={f.passage} onChange={(e) => set("passage", e.target.value)} /></div></div>}

      {step === 3 && <div className="form-fields">
        <div><label className="label" htmlFor="entry-file">Pièces justificatives <span className="optional-label">plusieurs fichiers, 20 Mo chacun</span></label><input id="entry-file" type="file" multiple className="input file-input" required onChange={(e) => pick(Array.from(e.target.files ?? []))} /></div>
        {files.map((file, index) => {
          const cle = `${file.name}:${file.size}:${file.lastModified}:${hashes[index]}`;
          return <p key={`${file.name}:${file.lastModified}`} className="break-all rounded bg-slate-50 p-2 font-mono text-xs">
            {file.name} · SHA-256 : {hashes[index]}{uploadedFiles.has(cle) ? " · envoyé" : ""}
            <br /><span className="font-sans text-slate-500">Le serveur vérifie cette empreinte avant stockage.</span>
          </p>;
        })}
        <p className="security-note"><Icon name="shield" size={17} /> Le renseignement sera enregistré en brouillon. Il ne sera visible en recherche qu’après validation par un autre utilisateur.</p></div>}

      {step === 1 && dossiersLoading && <p className="loading-message">Chargement des dossiers accessibles…</p>}
      {step === 1 && <ErrorMsg msg={dossiersError} />}
      {!dossiersLoading && !dossiersError && dossiers?.length === 0 && step === 1 && <p className="empty-inline">Aucun dossier accessible pour la saisie.</p>}
      <ErrorMsg msg={err} />
      <div className="form-actions form-actions-between">
        <button type="button" className="button button-secondary" disabled={step === 1 || createdId !== null} onClick={() => setStep(step - 1)}>Précédent</button>
        {step < 3 ? <button type="button" className="button button-primary" disabled={step === 1 ? dossiersLoading || !dossier || !ok1 : !ok2} onClick={() => setStep(step + 1)}>Continuer <Icon name="arrow" size={17} /></button>
          : <button className="button button-primary" disabled={busy || !files.length || hashes.length !== files.length}>{busy ? "Envoi…" : createdId ? "Reprendre l’envoi" : "Enregistrer le brouillon"} <Icon name="arrow" size={17} /></button>}
      </div>
    </form>
  );
}
