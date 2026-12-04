import { useCallback, useEffect, useState } from 'react';
import { api, type ContactDto } from '../api';

/** The keeper list and threshold, for wording such as "your 3 keepers" outside the Keepers view. */
export function useContacts() {
  const [contacts, setContacts] = useState<ContactDto[] | null>(null);
  const [thresholdK, setThresholdK] = useState<number | null>(null);
  const reload = useCallback(async () => {
    try {
      const r = await api<{ contacts: ContactDto[]; thresholdK: number | null }>('/api/contacts');
      setContacts(r.contacts);
      setThresholdK(r.thresholdK);
    } catch {
      // Keep the last known list.
    }
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { contacts, thresholdK, reload };
}

export type ContactsApi = ReturnType<typeof useContacts>;
