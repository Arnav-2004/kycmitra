import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type KycStatus = "green" | "yellow" | "red";

export interface KycRecord {
  id: string;
  name?: string;
  confidence: number; // 0..1
  status: KycStatus;
  createdAt: string; // ISO
  // Optional media for verifier preview
  docUrl?: string; // object URL or remote URL to uploaded ID/document
  selfieUrl?: string; // optional captured selfie image URL
  videoUrl?: string; // optional video KYC recording URL
  docName?: string;
  mimeType?: string;
}

interface KycContextType {
  records: KycRecord[];
  addRecord: (
    rec: Omit<KycRecord, "id" | "createdAt"> & { name?: string }
  ) => KycRecord;
  updateLastYellow: (update: {
    confidence: number;
    status: KycStatus;
    name?: string;
    docUrl?: string;
    selfieUrl?: string;
    videoUrl?: string;
    docName?: string;
    mimeType?: string;
  }) => boolean;
  updateRecordStatus: (id: string, status: KycStatus) => boolean;
  clearAll: () => void;
}

const KycContext = createContext<KycContextType | undefined>(undefined);

const STORAGE_KEY = "kyc_records_v1";

export const KycProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [records, setRecords] = useState<KycRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as KycRecord[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {}
  }, [records]);

  const addRecord: KycContextType["addRecord"] = (rec) => {
    const newRec: KycRecord = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      createdAt: new Date().toISOString(),
      ...rec,
    };
    setRecords((prev) => [newRec, ...prev]);
    return newRec;
  };

  const updateLastYellow: KycContextType["updateLastYellow"] = (update) => {
    let updated = false;
    setRecords((prev) => {
      const next = [...prev];
      const idx = next.findIndex((r) => r.status === "yellow");
      if (idx !== -1) {
        const prevRec = next[idx];
        next[idx] = {
          ...prevRec,
          confidence: update.confidence,
          status: update.status,
          name: update.name ?? prevRec.name,
          docUrl: update.docUrl ?? prevRec.docUrl,
          selfieUrl: update.selfieUrl ?? prevRec.selfieUrl,
          videoUrl: update.videoUrl ?? prevRec.videoUrl,
          docName: update.docName ?? prevRec.docName,
          mimeType: update.mimeType ?? prevRec.mimeType,
        };
        updated = true;
      }
      return next;
    });
    return updated;
  };

  const updateRecordStatus: KycContextType["updateRecordStatus"] = (
    id,
    status
  ) => {
    let updated = false;
    setRecords((prev) => {
      const next = prev.map((r) => {
        if (r.id === id && r.status !== status) {
          updated = true;
          return { ...r, status };
        }
        return r;
      });
      return next;
    });
    return updated;
  };

  const clearAll = () => setRecords([]);

  const value = useMemo(
    () => ({
      records,
      addRecord,
      updateLastYellow,
      updateRecordStatus,
      clearAll,
    }),
    [records]
  );

  return <KycContext.Provider value={value}>{children}</KycContext.Provider>;
};

export const useKyc = () => {
  const ctx = useContext(KycContext);
  if (!ctx) throw new Error("useKyc must be used within KycProvider");
  return ctx;
};
