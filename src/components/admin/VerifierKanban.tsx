import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useKyc, KycRecord } from "@/context/KycContext";
import { CheckCircle2, Info, XCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const Column: React.FC<{
  title: string;
  color: string;
  items: KycRecord[];
  onItemClick?: (rec: KycRecord) => void;
  onDropItem?: (id: string) => void;
}> = ({ title, color, items, onItemClick, onDropItem }) => (
  <Card className="shadow-sm">
    <CardHeader>
      <CardTitle className="flex items-center gap-2">
        <span className={color + " text-lg"}>{title}</span>
        <Badge variant="secondary">{items.length}</Badge>
      </CardTitle>
    </CardHeader>
    <CardContent
      className="space-y-3 min-h-24"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const id = e.dataTransfer.getData("text/kyc-id");
        if (id && onDropItem) onDropItem(id);
      }}
    >
      {items.length === 0 && (
        <div className="text-sm text-muted-foreground">No items</div>
      )}
      {items.map((r) => (
        <div
          key={r.id}
          className="p-3 border rounded-md bg-background hover:bg-muted/40 transition cursor-pointer"
          onClick={() => onItemClick?.(r)}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData("text/kyc-id", r.id);
            // Allow drop on other columns
            e.dataTransfer.effectAllowed = "move";
          }}
        >
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">{r.name || "KYC"}</div>
              <div className="text-xs text-muted-foreground">
                {new Date(r.createdAt).toLocaleString()}
              </div>
            </div>
            <Badge>{Math.round(r.confidence * 100)}%</Badge>
          </div>
        </div>
      ))}
    </CardContent>
  </Card>
);

const VerifierKanban: React.FC = () => {
  const { records, clearAll, updateRecordStatus } = useKyc();
  const green = useMemo(
    () => records.filter((r) => r.status === "green"),
    [records]
  );
  const yellow = useMemo(
    () => records.filter((r) => r.status === "yellow"),
    [records]
  );
  const red = useMemo(
    () => records.filter((r) => r.status === "red"),
    [records]
  );

  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(() => {
    return selectedId ? records.find((r) => r.id === selectedId) ?? null : null;
  }, [records, selectedId]);

  const openPreview = (rec: KycRecord) => {
    setSelectedId(rec.id);
    setOpen(true);
  };

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Verifier</h1>
        <Button variant="outline" onClick={clearAll}>
          Clear
        </Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Column
          title="Red (Reject)"
          color="text-destructive"
          items={red}
          onDropItem={(id) => updateRecordStatus(id, "red")}
        />
        <Column
          title="Yellow (Need Info)"
          color="text-warning"
          items={yellow}
          onItemClick={openPreview}
          onDropItem={(id) => updateRecordStatus(id, "yellow")}
        />
        <Column
          title="Green (Approved)"
          color="text-accent"
          items={green}
          onDropItem={(id) => updateRecordStatus(id, "green")}
        />
      </div>
      <div className="text-xs text-muted-foreground">
        Thresholds: Green ≥ 80% • Yellow 60–79% • Red &lt; 60%
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Review KYC Evidence</DialogTitle>
            <DialogDescription>
              Inspect the uploaded document and Video KYC for this record.
            </DialogDescription>
          </DialogHeader>
          {selected ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium">{selected.name || "KYC"}</div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(selected.createdAt).toLocaleString()} • Confidence{" "}
                    {Math.round((selected.confidence || 0) * 100)}%
                  </div>
                </div>
                <Badge
                  className={
                    selected.status === "green"
                      ? "bg-accent"
                      : selected.status === "yellow"
                      ? "bg-warning"
                      : "bg-destructive"
                  }
                >
                  {selected.status}
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Document</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {selected.docUrl ? (
                      <img
                        src={selected.docUrl}
                        alt={selected.docName || "document"}
                        className="w-full max-h-80 object-contain rounded border"
                      />
                    ) : (
                      <div className="text-sm text-muted-foreground">
                        No document available
                      </div>
                    )}
                    {selected.docName && (
                      <div className="mt-2 text-xs text-muted-foreground">
                        {selected.docName}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Video KYC</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {selected.videoUrl ? (
                      <video
                        src={selected.videoUrl}
                        controls
                        className="w-full max-h-80 rounded border"
                      />
                    ) : (
                      <div className="text-sm text-muted-foreground">
                        No video available
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {selected.selfieUrl && (
                <div>
                  <div className="text-sm font-medium mb-2">Selfie</div>
                  <img
                    src={selected.selfieUrl}
                    alt="selfie"
                    className="max-h-64 rounded border"
                  />
                </div>
              )}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default VerifierKanban;
