import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Shield,
  Database,
  Key,
  FileText,
  User,
  Building,
  CreditCard,
  Link,
  CheckCircle,
  AlertTriangle,
  Copy,
  Download,
  Wallet,
} from "lucide-react";
import {
  ExtractedInformation,
  InformationExtractor,
} from "@/services/InformationExtractor";
import {
  BlockchainService,
  BlockchainRecord,
} from "@/services/BlockchainService";

interface BlockchainIntegrationProps {
  ocrResult?: {
    text: string;
    confidence: number;
    blocks: any[];
    bbox: any;
  };
  fileName: string;
}

const BlockchainIntegration: React.FC<BlockchainIntegrationProps> = ({
  ocrResult,
  fileName,
}) => {
  const [extractedInfo, setExtractedInfo] =
    useState<ExtractedInformation | null>(null);
  const [blockchainRecord, setBlockchainRecord] =
    useState<BlockchainRecord | null>(null);
  const [encryptionPassword, setEncryptionPassword] = useState("");
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [networkInfo, setNetworkInfo] = useState<{
    name: string;
    chainId: number;
  } | null>(null);
  const { toast } = useToast();

  const blockchainService = new BlockchainService();

  useEffect(() => {
    if (ocrResult) {
      // Extract information when OCR result is available
      const extracted = InformationExtractor.extractInformation(
        ocrResult.text,
        ocrResult.confidence
      );
      setExtractedInfo(extracted);
    }
  }, [ocrResult]);

  useEffect(() => {
    // Check network info
    const getNetworkInfo = async () => {
      const info = await blockchainService.getNetworkInfo();
      setNetworkInfo(info);
    };
    getNetworkInfo();
  }, []);

  const connectWallet = async () => {
    try {
      const address = await blockchainService.connectWallet();
      if (address) {
        setWalletAddress(address);
        toast({
          title: "Wallet Connected",
          description: `Connected to ${address.substring(
            0,
            6
          )}...${address.substring(address.length - 4)}`,
        });
      } else {
        toast({
          title: "Wallet Connection Failed",
          description: "Please install MetaMask or another Web3 wallet",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Connection Error",
        description: "Failed to connect wallet",
        variant: "destructive",
      });
    }
  };

  const storeOnBlockchain = async () => {
    if (!extractedInfo || !encryptionPassword) {
      toast({
        title: "Missing Information",
        description: "Please provide encryption password",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    try {
      const record = await blockchainService.storeOnBlockchain(
        extractedInfo,
        encryptionPassword
      );
      setBlockchainRecord(record);

      toast({
        title: "Data Stored Successfully",
        description: "Document has been encrypted and stored on blockchain",
      });
    } catch (error) {
      toast({
        title: "Storage Failed",
        description: "Failed to store data on blockchain",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "Copied to clipboard",
    });
  };

  const downloadRecord = () => {
    if (!blockchainRecord) return;

    const dataStr = JSON.stringify(blockchainRecord, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `blockchain-record-${blockchainRecord.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!ocrResult) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-muted-foreground text-center">
            Upload and process a document to see extracted information and
            blockchain integration
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Wallet Connection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Wallet className="h-5 w-5" />
            <span>Blockchain Wallet</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              {walletAddress ? (
                <>
                  <p className="text-sm font-medium">Connected</p>
                  <p className="text-xs text-muted-foreground">
                    {walletAddress.substring(0, 6)}...
                    {walletAddress.substring(walletAddress.length - 4)}
                  </p>
                  {networkInfo && (
                    <Badge variant="outline" className="text-xs">
                      {networkInfo.name} (Chain ID: {networkInfo.chainId})
                    </Badge>
                  )}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No wallet connected
                </p>
              )}
            </div>
            <Button onClick={connectWallet} disabled={!!walletAddress}>
              {walletAddress ? "Connected" : "Connect Wallet"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Extracted Information */}
      {extractedInfo && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Shield className="h-5 w-5" />
              <span>Extracted Information</span>
              <Badge variant="secondary">{extractedInfo.documentType}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Personal Information */}
            {Object.values(extractedInfo.personalInfo).some((val) => val) && (
              <div className="space-y-2">
                <h4 className="flex items-center space-x-2 text-sm font-medium">
                  <User className="h-4 w-4" />
                  <span>Personal Information</span>
                </h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {extractedInfo.personalInfo.name && (
                    <div>
                      <span className="text-muted-foreground">Name:</span>{" "}
                      {extractedInfo.personalInfo.name}
                    </div>
                  )}
                  {extractedInfo.personalInfo.email && (
                    <div>
                      <span className="text-muted-foreground">Email:</span>{" "}
                      {extractedInfo.personalInfo.email}
                    </div>
                  )}
                  {extractedInfo.personalInfo.phone && (
                    <div>
                      <span className="text-muted-foreground">Phone:</span>{" "}
                      {extractedInfo.personalInfo.phone}
                    </div>
                  )}
                  {extractedInfo.personalInfo.dateOfBirth && (
                    <div>
                      <span className="text-muted-foreground">DOB:</span>{" "}
                      {extractedInfo.personalInfo.dateOfBirth}
                    </div>
                  )}
                  {extractedInfo.personalInfo.nationality && (
                    <div>
                      <span className="text-muted-foreground">
                        Nationality:
                      </span>{" "}
                      {extractedInfo.personalInfo.nationality}
                    </div>
                  )}
                  {extractedInfo.personalInfo.idNumber && (
                    <div>
                      <span className="text-muted-foreground">ID Number:</span>{" "}
                      {extractedInfo.personalInfo.idNumber}
                    </div>
                  )}
                </div>
                {extractedInfo.personalInfo.address && (
                  <div className="text-sm">
                    <span className="text-muted-foreground">Address:</span>{" "}
                    {extractedInfo.personalInfo.address}
                  </div>
                )}
              </div>
            )}

            {/* Financial Information */}
            {Object.values(extractedInfo.financialInfo).some((val) => val) && (
              <div className="space-y-2">
                <h4 className="flex items-center space-x-2 text-sm font-medium">
                  <CreditCard className="h-4 w-4" />
                  <span>Financial Information</span>
                </h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {extractedInfo.financialInfo.accountNumber && (
                    <div>
                      <span className="text-muted-foreground">Account:</span>{" "}
                      ****{extractedInfo.financialInfo.accountNumber.slice(-4)}
                    </div>
                  )}
                  {extractedInfo.financialInfo.sortCode && (
                    <div>
                      <span className="text-muted-foreground">Sort Code:</span>{" "}
                      {extractedInfo.financialInfo.sortCode}
                    </div>
                  )}
                  {extractedInfo.financialInfo.iban && (
                    <div>
                      <span className="text-muted-foreground">IBAN:</span>{" "}
                      {extractedInfo.financialInfo.iban.substring(0, 8)}...
                    </div>
                  )}
                  {extractedInfo.financialInfo.creditScore && (
                    <div>
                      <span className="text-muted-foreground">
                        Credit Score:
                      </span>{" "}
                      {extractedInfo.financialInfo.creditScore}
                    </div>
                  )}
                  {extractedInfo.financialInfo.income && (
                    <div>
                      <span className="text-muted-foreground">Income:</span>{" "}
                      {extractedInfo.financialInfo.income}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Company Information */}
            {Object.values(extractedInfo.companyInfo).some((val) => val) && (
              <div className="space-y-2">
                <h4 className="flex items-center space-x-2 text-sm font-medium">
                  <Building className="h-4 w-4" />
                  <span>Company Information</span>
                </h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {extractedInfo.companyInfo.companyName && (
                    <div>
                      <span className="text-muted-foreground">Company:</span>{" "}
                      {extractedInfo.companyInfo.companyName}
                    </div>
                  )}
                  {extractedInfo.companyInfo.registrationNumber && (
                    <div>
                      <span className="text-muted-foreground">Reg Number:</span>{" "}
                      {extractedInfo.companyInfo.registrationNumber}
                    </div>
                  )}
                  {extractedInfo.companyInfo.taxId && (
                    <div>
                      <span className="text-muted-foreground">Tax ID:</span>{" "}
                      {extractedInfo.companyInfo.taxId}
                    </div>
                  )}
                  {extractedInfo.companyInfo.industry && (
                    <div>
                      <span className="text-muted-foreground">Industry:</span>{" "}
                      {extractedInfo.companyInfo.industry}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Metadata */}
            <div className="space-y-2 border-t pt-4">
              <h4 className="flex items-center space-x-2 text-sm font-medium">
                <FileText className="h-4 w-4" />
                <span>Metadata</span>
              </h4>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Confidence:</span>{" "}
                  {Math.round(extractedInfo.metadata.confidence)}%
                </div>
                <div>
                  <span className="text-muted-foreground">Extracted:</span>{" "}
                  {new Date(
                    extractedInfo.metadata.extractedAt
                  ).toLocaleDateString()}
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground">Hash:</span>
                  <div className="flex items-center space-x-2 mt-1">
                    <code className="text-xs bg-muted p-1 rounded flex-1">
                      {extractedInfo.metadata.hash}
                    </code>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        copyToClipboard(extractedInfo.metadata.hash)
                      }
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Blockchain Storage */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Database className="h-5 w-5" />
            <span>Decentralized Storage</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!blockchainRecord ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="encryption-password">Encryption Password</Label>
                <Input
                  id="encryption-password"
                  type="password"
                  placeholder="Enter a strong password to encrypt your data"
                  value={encryptionPassword}
                  onChange={(e) => setEncryptionPassword(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  This password will be used to encrypt your sensitive data
                  before storing on blockchain
                </p>
              </div>

              <Button
                onClick={storeOnBlockchain}
                disabled={isProcessing || !extractedInfo || !encryptionPassword}
                className="w-full"
              >
                {isProcessing ? (
                  <>Processing...</>
                ) : (
                  <>
                    <Key className="mr-2 h-4 w-4" />
                    Encrypt & Store on Blockchain
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center space-x-2 text-green-600">
                <CheckCircle className="h-5 w-5" />
                <span className="font-medium">
                  Successfully stored on blockchain
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <span className="text-sm text-muted-foreground">
                    Record ID:
                  </span>
                  <div className="flex items-center space-x-2 mt-1">
                    <code className="text-xs bg-muted p-1 rounded flex-1">
                      {blockchainRecord.id}
                    </code>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyToClipboard(blockchainRecord.id)}
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </div>

                <div>
                  <span className="text-sm text-muted-foreground">
                    Data Hash:
                  </span>
                  <div className="flex items-center space-x-2 mt-1">
                    <code className="text-xs bg-muted p-1 rounded flex-1">
                      {blockchainRecord.dataHash}
                    </code>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyToClipboard(blockchainRecord.dataHash)}
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </div>

                {blockchainRecord.txHash && (
                  <div>
                    <span className="text-sm text-muted-foreground">
                      Transaction Hash:
                    </span>
                    <div className="flex items-center space-x-2 mt-1">
                      <code className="text-xs bg-muted p-1 rounded flex-1">
                        {blockchainRecord.txHash}
                      </code>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          copyToClipboard(blockchainRecord.txHash!)
                        }
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">
                      Document Type:
                    </span>{" "}
                    {blockchainRecord.documentType}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Timestamp:</span>{" "}
                    {new Date(blockchainRecord.timestamp).toLocaleString()}
                  </div>
                  {blockchainRecord.blockNumber && (
                    <div>
                      <span className="text-muted-foreground">
                        Block Number:
                      </span>{" "}
                      {blockchainRecord.blockNumber}
                    </div>
                  )}
                </div>

                <Button
                  onClick={downloadRecord}
                  variant="outline"
                  className="w-full"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download Blockchain Record
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Security Features */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Shield className="h-5 w-5" />
            <span>Security Features</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-start space-x-3 p-3 rounded-lg border">
              <Key className="h-5 w-5 text-blue-500 mt-0.5" />
              <div>
                <h5 className="font-medium text-sm">End-to-End Encryption</h5>
                <p className="text-xs text-muted-foreground">
                  Data is encrypted with AES-256 before blockchain storage
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg border">
              <Database className="h-5 w-5 text-green-500 mt-0.5" />
              <div>
                <h5 className="font-medium text-sm">Immutable Storage</h5>
                <p className="text-xs text-muted-foreground">
                  Records are permanently stored on blockchain
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg border">
              <CheckCircle className="h-5 w-5 text-purple-500 mt-0.5" />
              <div>
                <h5 className="font-medium text-sm">Data Integrity</h5>
                <p className="text-xs text-muted-foreground">
                  Cryptographic hashes ensure data hasn't been tampered
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default BlockchainIntegration;
