import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  BlockchainService,
  BlockchainRecord,
} from "../../services/BlockchainService";
import { ExtractedInformation } from "../../services/InformationExtractor";
import { Eye, EyeOff } from "lucide-react";

export const DataViewer: React.FC = () => {
  const [records, setRecords] = useState<BlockchainRecord[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<BlockchainRecord | null>(
    null
  );
  const [decryptedData, setDecryptedData] =
    useState<ExtractedInformation | null>(null);
  const [passwords, setPasswords] = useState<Record<string, string>>({});
  const [decryptingId, setDecryptingId] = useState<string | null>(null);
  const [pwVisible, setPwVisible] = useState<Record<string, boolean>>({});
  const [walletAddress, setWalletAddress] = useState<string>("");

  const blockchainService = new BlockchainService();

  useEffect(() => {
    loadStoredRecords();
    checkWalletConnection();
  }, []);

  const loadStoredRecords = () => {
    try {
      const stored = localStorage.getItem("blockchain_records");
      if (stored) {
        const parsedRecords: BlockchainRecord[] = JSON.parse(stored);
        setRecords(parsedRecords);
      }
    } catch (error) {
      console.error("Error loading records:", error);
    }
  };

  const checkWalletConnection = async () => {
    if (blockchainService.isWalletConnected()) {
      try {
        const address = await (blockchainService as any).getWalletAddress();
        setWalletAddress(address || "Not connected");
      } catch (error) {
        console.error("Error getting wallet address:", error);
      }
    }
  };

  const handleDecrypt = async (record: BlockchainRecord) => {
    const pwd = passwords[record.id] || "";
    if (!pwd.trim()) {
      alert("Please enter decryption password");
      return;
    }

    setDecryptingId(record.id);
    try {
      const decrypted = await blockchainService.retrieveFromBlockchain(
        record.id,
        pwd
      );
      if (decrypted) {
        setDecryptedData(decrypted);
        setSelectedRecord(record);
        // Optionally clear password for security after success
        setPasswords((prev) => ({ ...prev, [record.id]: "" }));
      } else {
        alert("Failed to decrypt data. Check your password.");
      }
    } catch (error) {
      console.error("Decryption error:", error);
      alert("Decryption failed. Check your password.");
    }
    setDecryptingId(null);
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("Copied to clipboard!");
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>🔗 Blockchain Data Viewer</CardTitle>
          <p className="text-sm text-gray-600">
            View and decrypt your stored documents
          </p>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <strong>Wallet Connected:</strong>{" "}
            {walletAddress || "Not connected"}
          </div>
          <div className="mb-4">
            <strong>Total Records:</strong> {records.length}
          </div>
        </CardContent>
      </Card>

      {records.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-gray-500">
              No blockchain records found. Upload and process a document first.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">📄 Stored Records</h3>
          {records.map((record) => (
            <Card key={record.id} className="border">
              <CardContent className="pt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p>
                      <strong>Document Type:</strong> {record.documentType}
                    </p>
                    <p>
                      <strong>Timestamp:</strong> {formatDate(record.timestamp)}
                    </p>
                    <p>
                      <strong>Data Hash:</strong>
                      <code className="text-xs bg-gray-100 px-1 rounded ml-1">
                        {record.dataHash.substring(0, 16)}...
                      </code>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => copyToClipboard(record.dataHash)}
                        className="ml-1 h-6 px-2"
                      >
                        📋
                      </Button>
                    </p>
                    {record.txHash && (
                      <p>
                        <strong>Transaction Hash:</strong>
                        <code className="text-xs bg-green-100 px-1 rounded ml-1">
                          {record.txHash.substring(0, 16)}...
                        </code>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => copyToClipboard(record.txHash!)}
                          className="ml-1 h-6 px-2"
                        >
                          📋
                        </Button>
                      </p>
                    )}
                    {record.blockNumber && (
                      <p>
                        <strong>Block Number:</strong> {record.blockNumber}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Input
                          type={pwVisible[record.id] ? "text" : "password"}
                          placeholder="Decryption password"
                          value={passwords[record.id] || ""}
                          onChange={(e) =>
                            setPasswords((prev) => ({
                              ...prev,
                              [record.id]: e.target.value,
                            }))
                          }
                          className="pr-10"
                        />
                        <button
                          type="button"
                          aria-label={
                            pwVisible[record.id]
                              ? "Hide password"
                              : "Show password"
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          onClick={() =>
                            setPwVisible((prev) => ({
                              ...prev,
                              [record.id]: !prev[record.id],
                            }))
                          }
                        >
                          {pwVisible[record.id] ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                      <Button
                        onClick={() => handleDecrypt(record)}
                        disabled={decryptingId === record.id}
                        size="sm"
                      >
                        {decryptingId === record.id ? "🔓..." : "🔓 Decrypt"}
                      </Button>
                    </div>

                    {selectedRecord?.id === record.id && decryptedData && (
                      <div className="mt-4 p-3 bg-gray-50 rounded">
                        <h4 className="font-semibold mb-2">
                          📋 Decrypted Data:
                        </h4>
                        <pre className="text-xs overflow-auto max-h-40 bg-white p-2 rounded border">
                          {JSON.stringify(decryptedData, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>ℹ️ Storage Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm">
            <p>
              <strong>🏠 Local Storage:</strong> Encrypted data stored in your
              browser
            </p>
            <p>
              <strong>⛓️ Blockchain:</strong> Document hashes stored on Ethereum
              network
            </p>
            <p>
              <strong>🌐 IPFS Simulation:</strong> Decentralized storage
              simulation
            </p>
            <p>
              <strong>🔐 Security:</strong> All sensitive data is AES-256
              encrypted
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
