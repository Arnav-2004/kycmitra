import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  BlockchainService,
  BlockchainRecord,
} from "@/services/BlockchainService";
import {
  Gift,
  ShieldCheck,
  Clock,
  IndianRupee,
  CheckCircle,
  Copy,
  Link2,
} from "lucide-react";

type BankOffer = {
  id: string;
  bank: string;
  title: string;
  description: string;
  discount?: string;
  cashBack?: string;
  eligibility: string[];
  expiresOn: string; // ISO date
  logo?: string;
  ctaUrl?: string;
};

const fetchOffers = async (): Promise<BankOffer[]> => {
  try {
    const res = await fetch("/offers.json", { cache: "no-cache" });
    if (!res.ok) throw new Error("failed");
    return (await res.json()) as BankOffer[];
  } catch {
    // Fallback: minimal inline offers
    return [
      {
        id: "hdfc-festive",
        bank: "HDFC Bank",
        title: "Festive Bonanza on Credit Cards",
        description:
          "Up to 10% instant discount on partner merchants during the festive season.",
        discount: "Up to 10%",
        eligibility: ["Valid KYC", "Active HDFC Credit/Debit Card"],
        expiresOn: new Date(
          Date.now() + 1000 * 60 * 60 * 24 * 14
        ).toISOString(),
        logo: "/placeholder.svg",
      },
      {
        id: "sbi-dhamaka",
        bank: "SBI",
        title: "Big Festive Dhamaka",
        description: "Assured cashback on EMI purchases with select partners.",
        cashBack: "Up to ₹5,000",
        eligibility: ["Valid KYC", "SBI Card/Account"],
        expiresOn: new Date(
          Date.now() + 1000 * 60 * 60 * 24 * 30
        ).toISOString(),
        logo: "/placeholder.svg",
      },
    ];
  }
};

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString();
  } catch {
    return iso;
  }
};

const KycDialog: React.FC<{
  open: boolean;
  onOpenChange: (v: boolean) => void;
  offer: BankOffer | null;
  onSubmitted?: (offerId: string, token: string) => void;
}> = ({ open, onOpenChange, offer, onSubmitted }) => {
  const { toast } = useToast();
  const [records, setRecords] = useState<BlockchainRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState<null | { id: string; hash: string }>(
    null
  );
  const service = useMemo(() => new BlockchainService(), []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const list = await service.getRecordsByOwner();
        setRecords(list);
        if (list.length && !selectedId) setSelectedId(list[0].id);
      } finally {
        setLoading(false);
      }
    };
    if (open) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const verify = async () => {
    if (!selectedId || !password) {
      toast({
        title: "Missing details",
        description: "Choose a record and enter password",
        variant: "destructive",
      });
      return;
    }
    setVerifying(true);
    try {
      const rec = records.find((r) => r.id === selectedId);
      if (!rec) throw new Error("record_not_found");
      const ok = await service.verifyDataIntegrity(rec, password);
      const data = ok
        ? await service.retrieveFromBlockchain(rec.id, password)
        : null;
      if (ok && data) {
        const v = { id: rec.id, hash: rec.dataHash };
        setVerified(v);
        const token = `kyc:${v.id}:${v.hash}`;
        if (offer?.id) onSubmitted?.(offer.id, token);
        toast({
          title: "KYC Verified",
          description: `${data.personalInfo.name || "User"} verified for ${
            offer?.bank
          }`,
        });
      } else {
        toast({
          title: "Verification failed",
          description: "Incorrect password or tampered data",
          variant: "destructive",
        });
      }
    } catch (e) {
      toast({
        title: "Verification error",
        description: "Could not verify record",
        variant: "destructive",
      });
    } finally {
      setVerifying(false);
    }
  };

  const copyToken = () => {
    if (!verified) return;
    const token = `kyc:${verified.id}:${verified.hash}`;
    navigator.clipboard.writeText(token);
    toast({ title: "Copied", description: "KYC token copied" });
  };

  const goCreate = () => {
    // Soft navigation by setting location hash; Dashboard listens via tabs
    window.location.hash = "#upload";
    onOpenChange(false);
  };

  // Reset verification state when switching offers or (re)opening
  useEffect(() => {
    if (open) {
      setVerified(null);
      setPassword("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, offer?.id]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Start KYC for {offer?.bank}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="text-sm text-muted-foreground">
            Use your blockchain KYC record. If you don’t have one, create it
            from your document first.
          </div>
          {loading ? (
            <div className="text-sm">Loading your records…</div>
          ) : records.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm">No KYC records found.</p>
              <Button onClick={goCreate}>Create KYC from document</Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <Label htmlFor="record">Choose record</Label>
                <select
                  id="record"
                  className="mt-1 w-full h-10 rounded-md border bg-background px-3 text-sm"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {records.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.documentType || "Document"} •{" "}
                      {new Date(r.timestamp).toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="pwd">Encryption password</Label>
                <Input
                  id="pwd"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password used during KYC"
                />
              </div>
              <div className="flex items-center gap-2">
                <Button onClick={verify} disabled={verifying}>
                  {verifying ? "Verifying…" : "Verify & Proceed"}
                </Button>
                <Button variant="outline" onClick={goCreate}>
                  Create new KYC
                </Button>
              </div>
              {verified && (
                <div className="flex items-center justify-between rounded-md border p-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <CheckCircle className="h-4 w-4 text-accent" /> Verified
                    </div>
                    <div className="text-xs text-muted-foreground break-all">
                      kyc:{verified.id}:{verified.hash}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" onClick={copyToken}>
                      <Copy className="h-4 w-4 mr-1" />
                      Copy token
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        window.open(offer?.ctaUrl || "#", "_blank")
                      }
                    >
                      <Link2 className="h-4 w-4 mr-1" />
                      Go to bank
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

const BankOffers: React.FC = () => {
  const [offers, setOffers] = useState<BankOffer[] | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<BankOffer | null>(null);
  const [statuses, setStatuses] = useState<
    Record<string, "pending" | "approved" | "rejected">
  >({});

  useEffect(() => {
    fetchOffers().then(setOffers);
  }, []);

  // Load saved statuses
  useEffect(() => {
    try {
      const raw = localStorage.getItem("offer_kyc_statuses");
      if (raw) setStatuses(JSON.parse(raw));
    } catch {}
  }, []);

  // Persist statuses
  useEffect(() => {
    try {
      localStorage.setItem("offer_kyc_statuses", JSON.stringify(statuses));
    } catch {}
  }, [statuses]);

  const openKyc = (offer: BankOffer) => {
    setActive(offer);
    setOpen(true);
  };

  const markSubmitted = (offerId: string, _token: string) => {
    setStatuses((s) => ({ ...s, [offerId]: "pending" }));
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Gift className="h-6 w-6" />
          <div>
            <h1 className="text-2xl font-bold">Festive Bank Offers</h1>
            <p className="text-sm text-muted-foreground">
              One-stop KYC with blockchain hash
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {offers?.map((offer) => {
          const state = statuses[offer.id] || null;
          const pending = state === "pending";
          return (
            <Card
              key={offer.id}
              className="shadow-sm hover:shadow-md transition"
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    <div className="flex items-center gap-3">
                      <img
                        src={offer.logo || "/placeholder.svg"}
                        alt={offer.bank}
                        className="h-8 w-8 rounded"
                      />
                      <div>
                        <div className="font-semibold">{offer.bank}</div>
                        <div className="text-sm text-muted-foreground">
                          {offer.title}
                        </div>
                      </div>
                    </div>
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    {pending && (
                      <Badge
                        className="bg-yellow-100 text-yellow-800"
                        variant="secondary"
                      >
                        Pending by bank
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-xs">
                      <Clock className="h-3 w-3 mr-1" />
                      Till {formatDate(offer.expiresOn)}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {offer.description}
                </p>
                <div className="flex flex-wrap gap-2">
                  {offer.discount && (
                    <Badge
                      className="bg-primary/10 text-primary"
                      variant="secondary"
                    >
                      <IndianRupee className="h-3 w-3 mr-1" />
                      {offer.discount}
                    </Badge>
                  )}
                  {offer.cashBack && (
                    <Badge
                      className="bg-accent/10 text-accent"
                      variant="secondary"
                    >
                      Cashback {offer.cashBack}
                    </Badge>
                  )}
                  <Badge variant="secondary" className="flex items-center">
                    <ShieldCheck className="h-3 w-3 mr-1" />
                    KYC required
                  </Badge>
                </div>
                <div>
                  <div className="text-xs font-medium mb-1">Eligibility</div>
                  <ul className="text-xs text-muted-foreground list-disc pl-5 space-y-1">
                    {offer.eligibility.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </div>
                <div className="pt-2">
                  <Button
                    className="w-full"
                    onClick={() => openKyc(offer)}
                    disabled={pending}
                    variant={pending ? "secondary" : "default"}
                  >
                    {pending
                      ? "KYC submitted • Pending"
                      : `Start KYC for ${offer.bank}`}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <KycDialog
        open={open}
        onOpenChange={setOpen}
        offer={active}
        onSubmitted={markSubmitted}
      />
    </div>
  );
};

export default BankOffers;
