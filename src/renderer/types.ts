export interface VaultEntryLite {
  id: string;
  title: string;
  url: string;
  username: string;
  notes: string;
  totpSecret: string | null;
  category: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export type View = 'vault' | 'settings' | 'about';
