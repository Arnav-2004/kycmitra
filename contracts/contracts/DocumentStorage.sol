// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title DocumentStorage
 * @dev Smart contract for storing encrypted document hashes on blockchain
 * This contract provides decentralized storage for KYC document verification
 */
contract DocumentStorage is Ownable, ReentrancyGuard {
    struct Document {
        string dataHash; // Hash of the encrypted document data
        string documentType; // Type of document (passport, license, etc.)
        string ipfsHash; // IPFS hash for off-chain storage
        address owner; // Address of the document owner
        uint256 timestamp; // When the document was stored
        bool isActive; // Whether the document is still valid
    }

    // Mapping from document ID to document data
    mapping(uint256 => Document) public documents;

    // Mapping from owner address to their document IDs
    mapping(address => uint256[]) public ownerDocuments;

    // Document counter for unique IDs
    uint256 public documentCounter = 0;

    // Constructor
    constructor(address initialOwner) Ownable(initialOwner) {
        // Initialize the contract with the deployer as the owner
    }

    // Events
    event DocumentStored(
        uint256 indexed documentId,
        address indexed owner,
        string dataHash,
        string documentType,
        uint256 timestamp
    );

    event DocumentUpdated(
        uint256 indexed documentId,
        string newDataHash,
        uint256 timestamp
    );

    event DocumentDeactivated(uint256 indexed documentId, uint256 timestamp);

    /**
     * @dev Store a new document on the blockchain
     * @param dataHash Hash of the encrypted document data
     * @param documentType Type of document being stored
     * @param ipfsHash IPFS hash for off-chain storage
     * @return documentId The unique ID of the stored document
     */
    function storeDocument(
        string memory dataHash,
        string memory documentType,
        string memory ipfsHash
    ) public nonReentrant returns (uint256) {
        require(bytes(dataHash).length > 0, "Data hash cannot be empty");
        require(
            bytes(documentType).length > 0,
            "Document type cannot be empty"
        );

        documentCounter++;
        uint256 documentId = documentCounter;

        documents[documentId] = Document({
            dataHash: dataHash,
            documentType: documentType,
            ipfsHash: ipfsHash,
            owner: msg.sender,
            timestamp: block.timestamp,
            isActive: true
        });

        ownerDocuments[msg.sender].push(documentId);

        emit DocumentStored(
            documentId,
            msg.sender,
            dataHash,
            documentType,
            block.timestamp
        );

        return documentId;
    }

    /**
     * @dev Retrieve document information by ID
     * @param documentId The unique ID of the document
     * @return dataHash The hash of the encrypted data
     * @return documentType The type of document
     * @return ipfsHash The IPFS hash
     * @return owner The owner's address
     * @return timestamp When the document was stored
     */
    function getDocument(
        uint256 documentId
    )
        public
        view
        returns (
            string memory dataHash,
            string memory documentType,
            string memory ipfsHash,
            address owner,
            uint256 timestamp
        )
    {
        require(
            documentId > 0 && documentId <= documentCounter,
            "Invalid document ID"
        );
        Document memory doc = documents[documentId];
        require(doc.isActive, "Document is not active");

        return (
            doc.dataHash,
            doc.documentType,
            doc.ipfsHash,
            doc.owner,
            doc.timestamp
        );
    }

    /**
     * @dev Get all document IDs owned by a specific address
     * @param owner The address to query documents for
     * @return Array of document IDs
     */
    function getDocumentsByOwner(
        address owner
    ) public view returns (uint256[] memory) {
        return ownerDocuments[owner];
    }

    /**
     * @dev Update the data hash of an existing document (owner only)
     * @param documentId The ID of the document to update
     * @param newDataHash The new data hash
     */
    function updateDocumentHash(
        uint256 documentId,
        string memory newDataHash
    ) public {
        require(
            documentId > 0 && documentId <= documentCounter,
            "Invalid document ID"
        );
        require(
            documents[documentId].owner == msg.sender,
            "Only owner can update document"
        );
        require(documents[documentId].isActive, "Document is not active");
        require(bytes(newDataHash).length > 0, "New data hash cannot be empty");

        documents[documentId].dataHash = newDataHash;

        emit DocumentUpdated(documentId, newDataHash, block.timestamp);
    }

    /**
     * @dev Deactivate a document (owner only)
     * @param documentId The ID of the document to deactivate
     */
    function deactivateDocument(uint256 documentId) public {
        require(
            documentId > 0 && documentId <= documentCounter,
            "Invalid document ID"
        );
        require(
            documents[documentId].owner == msg.sender,
            "Only owner can deactivate document"
        );
        require(documents[documentId].isActive, "Document is already inactive");

        documents[documentId].isActive = false;

        emit DocumentDeactivated(documentId, block.timestamp);
    }

    /**
     * @dev Verify document integrity by comparing hashes
     * @param documentId The ID of the document to verify
     * @param providedHash The hash to verify against
     * @return bool True if hashes match
     */
    function verifyDocument(
        uint256 documentId,
        string memory providedHash
    ) public view returns (bool) {
        require(
            documentId > 0 && documentId <= documentCounter,
            "Invalid document ID"
        );
        Document memory doc = documents[documentId];
        require(doc.isActive, "Document is not active");

        return
            keccak256(abi.encodePacked(doc.dataHash)) ==
            keccak256(abi.encodePacked(providedHash));
    }

    /**
     * @dev Check if a document exists and is active
     * @param documentId The ID of the document to check
     * @return bool True if document exists and is active
     */
    function documentExists(uint256 documentId) public view returns (bool) {
        return
            documentId > 0 &&
            documentId <= documentCounter &&
            documents[documentId].isActive;
    }

    /**
     * @dev Get the total number of stored documents
     * @return uint256 Total number of documents
     */
    function getTotalDocuments() public view returns (uint256) {
        return documentCounter;
    }

    /**
     * @dev Emergency function to pause contract (owner only)
     * This is for emergency situations only
     */
    function emergencyPause() public onlyOwner {
        // Implementation would depend on using OpenZeppelin's Pausable contract
        // For simplicity, we're omitting this in this basic version
    }
}
