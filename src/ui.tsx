import { NIVEAUX } from "./types";

const LEVEL_STYLES = [
  "level-public",
  "level-internal",
  "level-limited",
  "level-confidential",
  "level-secret",
];
const STATUS_LABELS: Record<string, string> = {
  actif: "Actif",
  brouillon: "Brouillon",
  soumis: "En validation",
  a_corriger: "À corriger",
  valide: "Validé",
  rejete: "Rejeté",
};
const STATUS_STYLES: Record<string, string> = {
  actif: "status-approved",
  brouillon: "status-draft",
  soumis: "status-pending",
  a_corriger: "status-correction",
  valide: "status-approved",
  rejete: "status-rejected",
};

export const NiveauBadge = ({ n }: { n: number }) => (
  <span className={`level-badge ${LEVEL_STYLES[n] ?? LEVEL_STYLES[0]}`}>
    N{n} · {NIVEAUX[n] ?? "Non défini"}
  </span>
);
export const StatutBadge = ({ s }: { s: string }) => (
  <span className={`status-badge ${STATUS_STYLES[s] ?? "status-draft"}`}>
    {STATUS_LABELS[s] ?? s.replace(/_/g, " ")}
  </span>
);
export const ErrorMsg = ({ msg }: { msg: string | null }) => msg ? (
  <p role="alert" className="error-message">{msg}</p>
) : null;
export const Loading = () => <p className="loading-message">Chargement…</p>;

const ICON_PATHS: Record<string, string> = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z",
  folder: "M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 10h18",
  search: "m20 20-4.4-4.4 M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15z",
  check: "m5 12 4 4L19 6",
  plus: "M12 5v14 M5 12h14",
  edit: "M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z",
  pause: "M8 5v14 M16 5v14",
  close: "M18 6 6 18 M6 6l12 12",
  logout: "M10 17l5-5-5-5 M15 12H3 M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6",
  shield: "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z M9 12l2 2 4-4",
  eye: "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  "eye-off": "M3 3l18 18 M10.6 10.6A2 2 0 0 0 13.4 13.4 M9.8 5.3A11.5 11.5 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-2.1 3.1 M6.2 6.2A16.5 16.5 0 0 0 2 12s3.5 7 10 7a10.5 10.5 0 0 0 4-.8",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M8 13h8 M8 17h8",
  arrow: "M5 12h14 M12 5l7 7-7 7",
  send: "M22 2 11 13 M22 2 15 22 11 13 2 9 22 2",
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICON_PATHS[name] ?? ICON_PATHS.file} />
    </svg>
  );
}
