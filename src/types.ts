export type Niveau = 0 | 1 | 2 | 3 | 4;
export const NIVEAUX: Record<number, string> = { 0: "Public", 1: "Interne", 2: "Restreint", 3: "Confidentiel", 4: "Très restreint" };
export type Statut = "brouillon" | "soumis" | "valide" | "rejete";
export interface User { id: number; identifiant: string; roles: string[]; niveau_max: Niveau | null }
export interface Dossier { id: number; titre: string; finalite: string; niveau: Niveau; statut: string; echeance?: string }
export interface Source { id: number; editeur: string; titre: string; url: string; publication?: string; licence?: string; passage?: string; degre_verification?: string; pieces?: Piece[] }
export interface Piece { id: number; type: string; taille: number; empreinte: string; niveau: Niveau }
export interface Renseignement {
  id: number; dossier: number; dossier_titre?: string; titre: string; resume: string; type: string; niveau: Niveau; statut: Statut;
  auteur: number; date_fait?: string; zone?: string; sources?: Source[];
}
export interface SearchResponse { q: string; total: number; resultats: Renseignement[] }
