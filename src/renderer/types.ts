export interface VaultEntryLite {
  id: string;
  title: string;
  url: string;
  username: string;
  notes: string;
  /** true ako zapis ima pohranjenu TOTP tajnu (sama tajna se šalje samo kroz entry:get). */
  hasTotp: boolean;
  category: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export type View = 'vault' | 'settings' | 'about';
