import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTheme } from "next-themes";
import { BlockchainService } from "@/services/BlockchainService";
import {
  Copy,
  CheckCircle2,
  Brush,
  Bell,
  ShieldCheck,
  Wallet,
  RefreshCw,
  Trash2,
  Info,
} from "lucide-react";

const SettingsPanel: React.FC = () => {
  const { toast } = useToast();
  const { theme, setTheme, systemTheme } = useTheme();
  const [notif, setNotif] = useState({
    marketing: true,
    product: true,
    alerts: true,
  });
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [network, setNetwork] = useState<{
    name: string;
    chainId: number;
  } | null>(null);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const service = useMemo(() => new BlockchainService(), []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("settings_notifications");
      if (raw) setNotif(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    localStorage.setItem("settings_notifications", JSON.stringify(notif));
  }, [notif]);

  useEffect(() => {
    const load = async () => {
      const info = await service.getNetworkInfo();
      setNetwork(info);
      // Best-effort read of wallet address
      try {
        // @ts-ignore private
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const signer = (service as any).signer;
        if (signer) setWalletAddress(await signer.getAddress());
      } catch {}
    };
    load();
  }, [service]);

  const connectWallet = async () => {
    setLoadingWallet(true);
    const addr = await service.connectWallet();
    setWalletAddress(addr);
    const info = await service.getNetworkInfo();
    setNetwork(info);
    setLoadingWallet(false);
    if (addr) {
      toast({
        title: "Wallet connected",
        description: `${addr.slice(0, 6)}...${addr.slice(-4)}`,
      });
    } else {
      toast({
        title: "Wallet not available",
        description: "Install MetaMask or another wallet",
        variant: "destructive",
      });
    }
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied", description: "Copied to clipboard" });
  };

  const refreshNetwork = async () => {
    const info = await service.getNetworkInfo();
    setNetwork(info);
  };

  const clearKycRecords = () => {
    localStorage.removeItem("blockchain_records");
    toast({ title: "Cleared", description: "Local KYC records removed" });
  };

  const clearOfferStatuses = () => {
    localStorage.removeItem("offer_kyc_statuses");
    toast({ title: "Cleared", description: "Offer statuses reset" });
  };

  const currentTheme = theme === "system" ? systemTheme : theme;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Brush className="h-6 w-6" />
          <div>
            <h1 className="text-2xl font-bold">Settings</h1>
            <p className="text-sm text-muted-foreground">
              Personalize your experience
            </p>
          </div>
        </div>
        {currentTheme && <Badge variant="outline">Theme: {currentTheme}</Badge>}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brush className="h-5 w-5" /> Appearance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Theme</Label>
              <Select
                value={theme as string}
                onValueChange={(v) => setTheme(v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select theme" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="dark">Dark</SelectItem>
                  <SelectItem value="system">System</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-md border p-3 text-sm text-muted-foreground">
              The theme applies to charts, toasts, and UI elements.
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" /> Notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">Product updates</div>
                <div className="text-xs text-muted-foreground">
                  New features and improvements
                </div>
              </div>
              <Switch
                checked={notif.product}
                onCheckedChange={(v) => setNotif({ ...notif, product: v })}
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">Marketing emails</div>
                <div className="text-xs text-muted-foreground">
                  Promotions and tips
                </div>
              </div>
              <Switch
                checked={notif.marketing}
                onCheckedChange={(v) => setNotif({ ...notif, marketing: v })}
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">Important alerts</div>
                <div className="text-xs text-muted-foreground">
                  Security and account alerts
                </div>
              </div>
              <Switch
                checked={notif.alerts}
                onCheckedChange={(v) => setNotif({ ...notif, alerts: v })}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5" /> Data & Privacy
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">Local KYC records</div>
                <div className="text-xs text-muted-foreground">
                  Remove encrypted records stored in this browser
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={clearKycRecords}>
                <Trash2 className="h-4 w-4 mr-1" />
                Clear
              </Button>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">Offer statuses</div>
                <div className="text-xs text-muted-foreground">
                  Reset pending/approved states
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={clearOfferStatuses}>
                <Trash2 className="h-4 w-4 mr-1" />
                Reset
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5" /> Wallet & Blockchain
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {walletAddress ? (
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <div className="text-sm font-medium">Connected</div>
                  <div className="text-xs text-muted-foreground">
                    {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
                  </div>
                  {network && (
                    <Badge variant="secondary">
                      {network.name} • Chain {network.chainId}
                    </Badge>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => copy(walletAddress)}
                  >
                    <Copy className="h-4 w-4 mr-1" />
                    Copy
                  </Button>
                  <Button variant="outline" size="sm" onClick={refreshNetwork}>
                    <RefreshCw className="h-4 w-4 mr-1" />
                    Refresh
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <div className="text-sm font-medium">No wallet connected</div>
                  <div className="text-xs text-muted-foreground">
                    Connect MetaMask or compatible wallet
                  </div>
                </div>
                <Button onClick={connectWallet} disabled={loadingWallet}>
                  {loadingWallet ? "Connecting…" : "Connect"}
                </Button>
              </div>
            )}
            <div className="rounded-md border p-3 text-xs text-muted-foreground flex items-center gap-2">
              <Info className="h-4 w-4" /> We won’t store your private keys.
              Connection is handled by your wallet.
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5" /> About
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <div>KYC Mitra • One-stop KYC with blockchain hash</div>
            <div>Version: 0.0.0</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SettingsPanel;
