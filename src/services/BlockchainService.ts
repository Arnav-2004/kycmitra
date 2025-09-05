import { ethers } from "ethers";
import CryptoJS from "crypto-js";
import { ExtractedInformation } from "./InformationExtractor";

export interface BlockchainRecord {
  id: string;
  dataHash: string;
  encryptedData: string;
  timestamp: number;
  documentType: string;
  ownerAddress: string;
  txHash?: string;
  blockNumber?: number;
}

export interface DecentralizedStorage {
  ipfsHash?: string;
  arweaveId?: string;
  filecoinCid?: string;
}

export class BlockchainService {
  private provider: ethers.JsonRpcProvider | ethers.BrowserProvider | null =
    null;
  private signer: ethers.Signer | null = null;
  private contract: ethers.Contract | null = null;

  // Simple smart contract ABI for document storage
  private static readonly CONTRACT_ABI = [
    "function storeDocument(string memory dataHash, string memory documentType, string memory ipfsHash) public returns (uint256)",
    "function getDocument(uint256 documentId) public view returns (string memory, string memory, string memory, address, uint256)",
    "function getDocumentsByOwner(address owner) public view returns (uint256[] memory)",
    "function updateDocumentHash(uint256 documentId, string memory newDataHash) public",
    "event DocumentStored(uint256 indexed documentId, address indexed owner, string dataHash, string documentType)",
    "event DocumentUpdated(uint256 indexed documentId, string newDataHash)",
  ];

  // Contract address from local deployment
  private static readonly CONTRACT_ADDRESS =
    "0x5FbDB2315678afecb367f032d93F642f64180aa3";

  constructor() {
    this.initializeProvider();
  }

  private async initializeProvider() {
    try {
      // Try to connect to MetaMask or other wallet
      if (typeof window !== "undefined" && (window as any).ethereum) {
        this.provider = new ethers.BrowserProvider((window as any).ethereum);
        this.signer = await this.provider.getSigner();
        this.contract = new ethers.Contract(
          BlockchainService.CONTRACT_ADDRESS,
          BlockchainService.CONTRACT_ABI,
          this.signer
        );
      } else {
        // Fallback to a public RPC for read-only operations
        this.provider = new ethers.JsonRpcProvider(
          "https://eth-mainnet.public.blastapi.io"
        );
      }
    } catch (error) {
      console.warn("Blockchain provider initialization failed:", error);
      // Continue without blockchain - we'll simulate the operations
    }
  }

  public async connectWallet(): Promise<string | null> {
    try {
      if (typeof window !== "undefined" && (window as any).ethereum) {
        await (window as any).ethereum.request({
          method: "eth_requestAccounts",
        });
        this.provider = new ethers.BrowserProvider((window as any).ethereum);
        this.signer = await this.provider.getSigner();
        const address = await this.signer.getAddress();

        this.contract = new ethers.Contract(
          BlockchainService.CONTRACT_ADDRESS,
          BlockchainService.CONTRACT_ABI,
          this.signer
        );

        return address;
      }
      throw new Error("No Ethereum wallet detected");
    } catch (error) {
      console.error("Wallet connection failed:", error);
      return null;
    }
  }

  public async encryptData(
    data: ExtractedInformation,
    password: string
  ): Promise<string> {
    const jsonData = JSON.stringify(data);
    return CryptoJS.AES.encrypt(jsonData, password).toString();
  }

  public async decryptData(
    encryptedData: string,
    password: string
  ): Promise<ExtractedInformation> {
    const bytes = CryptoJS.AES.decrypt(encryptedData, password);
    const decryptedData = bytes.toString(CryptoJS.enc.Utf8);
    return JSON.parse(decryptedData);
  }

  public async storeOnBlockchain(
    extractedInfo: ExtractedInformation,
    encryptionPassword: string
  ): Promise<BlockchainRecord> {
    try {
      // Encrypt the sensitive data
      const encryptedData = await this.encryptData(
        extractedInfo,
        encryptionPassword
      );

      // Create data hash for integrity verification
      const dataHash = CryptoJS.SHA256(
        JSON.stringify(extractedInfo)
      ).toString();

      // Simulate IPFS storage (in real implementation, use actual IPFS)
      const ipfsHash = await this.simulateIPFSStorage(encryptedData);

      const record: BlockchainRecord = {
        id: Date.now().toString(),
        dataHash,
        encryptedData,
        timestamp: Date.now(),
        documentType: extractedInfo.documentType,
        ownerAddress: (await this.getWalletAddress()) || "simulated_address",
      };

      if (this.contract && this.signer) {
        try {
          // Store on actual blockchain
          const tx = await this.contract.storeDocument(
            dataHash,
            extractedInfo.documentType,
            ipfsHash
          );

          const receipt = await tx.wait();
          record.txHash = receipt.transactionHash;
          record.blockNumber = receipt.blockNumber;

          console.log(
            "Document stored on blockchain:",
            receipt.transactionHash
          );
        } catch (contractError) {
          console.warn(
            "Blockchain storage failed, using simulation:",
            contractError
          );
          // Continue with simulation
        }
      }

      // Store locally for demonstration (in real app, this would be IPFS/Arweave)
      this.storeLocally(record);

      return record;
    } catch (error) {
      console.error("Blockchain storage error:", error);
      throw new Error("Failed to store data on blockchain");
    }
  }

  public async retrieveFromBlockchain(
    recordId: string,
    encryptionPassword: string
  ): Promise<ExtractedInformation | null> {
    try {
      // Retrieve from local storage (simulate blockchain retrieval)
      const record = this.retrieveLocally(recordId);
      if (!record) {
        return null;
      }

      // Decrypt the data
      const decryptedData = await this.decryptData(
        record.encryptedData,
        encryptionPassword
      );

      // Verify data integrity
      const calculatedHash = CryptoJS.SHA256(
        JSON.stringify(decryptedData)
      ).toString();
      if (calculatedHash !== record.dataHash) {
        throw new Error("Data integrity check failed");
      }

      return decryptedData;
    } catch (error) {
      console.error("Blockchain retrieval error:", error);
      return null;
    }
  }

  public async getRecordsByOwner(
    ownerAddress?: string
  ): Promise<BlockchainRecord[]> {
    try {
      const address = ownerAddress || (await this.getWalletAddress());
      const allRecords = this.getAllLocalRecords();
      // If no wallet connected, show all local records (demo mode)
      if (!address) return allRecords;
      return allRecords.filter((record) => record.ownerAddress === address);
    } catch (error) {
      console.error("Error fetching records:", error);
      return [];
    }
  }

  public async verifyDataIntegrity(
    record: BlockchainRecord,
    password: string
  ): Promise<boolean> {
    try {
      // Decrypt and compare plaintext hash with stored dataHash
      const decrypted = await this.decryptData(record.encryptedData, password);
      const calculatedHash = CryptoJS.SHA256(
        JSON.stringify(decrypted)
      ).toString();
      return calculatedHash === record.dataHash;
    } catch (error) {
      console.error("Integrity verification error:", error);
      return false;
    }
  }

  private async simulateIPFSStorage(data: string): Promise<string> {
    // Simulate IPFS hash generation
    const hash = CryptoJS.SHA256(data).toString();
    return `Qm${hash.substring(0, 44)}`;
  }

  private async getWalletAddress(): Promise<string | null> {
    try {
      if (this.signer) {
        return await this.signer.getAddress();
      }
      return null;
    } catch (error) {
      console.error("Error getting wallet address:", error);
      return null;
    }
  }

  private storeLocally(record: BlockchainRecord): void {
    try {
      const existingRecords = this.getAllLocalRecords();
      existingRecords.push(record);
      localStorage.setItem(
        "blockchain_records",
        JSON.stringify(existingRecords)
      );
    } catch (error) {
      console.error("Local storage error:", error);
    }
  }

  private retrieveLocally(recordId: string): BlockchainRecord | null {
    try {
      const records = this.getAllLocalRecords();
      return records.find((record) => record.id === recordId) || null;
    } catch (error) {
      console.error("Local retrieval error:", error);
      return null;
    }
  }

  private getAllLocalRecords(): BlockchainRecord[] {
    try {
      const stored = localStorage.getItem("blockchain_records");
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error("Error reading local records:", error);
      return [];
    }
  }

  public async getNetworkInfo(): Promise<{
    name: string;
    chainId: number;
  } | null> {
    try {
      if (this.provider) {
        const network = await this.provider.getNetwork();
        return {
          name: network.name,
          chainId: Number(network.chainId),
        };
      }
      return null;
    } catch (error) {
      console.error("Error getting network info:", error);
      return null;
    }
  }

  public isWalletConnected(): boolean {
    return this.signer !== null;
  }
}
