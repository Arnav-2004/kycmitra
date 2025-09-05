import CryptoJS from "crypto-js";

export interface ExtractedInformation {
  documentType: string;
  personalInfo: {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
    dateOfBirth?: string;
    nationality?: string;
    idNumber?: string;
  };
  financialInfo: {
    accountNumber?: string;
    sortCode?: string;
    iban?: string;
    creditScore?: string;
    income?: string;
  };
  companyInfo: {
    companyName?: string;
    registrationNumber?: string;
    taxId?: string;
    industry?: string;
  };
  metadata: {
    extractedAt: string;
    confidence: number;
    originalText: string;
    hash: string;
  };
}

export class InformationExtractor {
  // Regex patterns for different types of information
  private static readonly patterns = {
    email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
    phone: /(\+?\d{1,4}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g,
    name: /\b([A-Z][a-z]+ [A-Z][a-z]+(?:\s[A-Z][a-z]+)*)\b/g,
    accountNumber: /\b\d{8,12}\b/g,
    sortCode: /\b\d{2}-\d{2}-\d{2}\b/g,
    iban: /\b[A-Z]{2}\d{2}[A-Z0-9]{4}\d{7}([A-Z0-9]?){0,16}\b/g,
    dateOfBirth:
      /\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})|(\d{2,4}[\/\-]\d{1,2}[\/\-]\d{1,2})\b/g,
    idNumber: /\b[A-Z]{1,2}\d{6,9}[A-Z]?\b/g,
    taxId: /\b\d{3}-\d{2}-\d{4}\b/g,
    registrationNumber: /\b\d{8,10}\b/g,
    address:
      /\d+\s+[A-Za-z\s,]+(?:Street|St|Avenue|Ave|Road|Rd|Lane|Ln|Drive|Dr|Boulevard|Blvd)/gi,
  };

  // Document type detection keywords
  private static readonly documentTypes = {
    Passport: ["passport", "travel document"],
    "Driver License": [
      "driver",
      "license",
      "licence",
      "driving",
      "motor vehicle",
      "driver's license",
      "driving licence",
      "dl",
    ],
    "National ID": ["national", "identity", "citizen", "id card"],
    "Bank Statement": [
      "bank statement",
      "account balance",
      "transaction",
      "deposit",
      "withdrawal",
    ],
    "Utility Bill": [
      "utility",
      "electricity",
      "gas",
      "water",
      "internet",
      "phone bill",
    ],
    "Proof of Address": ["proof of address", "residence", "residential"],
    "Income Certificate": ["income", "salary", "employment", "payslip", "wage"],
    "Tax Document": ["tax", "hmrc", "irs", "revenue", "tax return"],
    "Business License": [
      "business",
      "license",
      "company",
      "corporation",
      "ltd",
      "llc",
    ],
    "Insurance Document": [
      "insurance",
      "policy",
      "premium",
      "coverage",
      "claim",
    ],
  };

  public static extractInformation(
    ocrText: string,
    confidence: number
  ): ExtractedInformation {
    const text = ocrText.toLowerCase();
    const originalText = ocrText;

    // Extract document type
    const documentType = this.detectDocumentType(text);

    // Extract personal information
    const personalInfo = this.extractPersonalInfo(originalText);

    // Extract financial information
    const financialInfo = this.extractFinancialInfo(originalText);

    // Extract company information
    const companyInfo = this.extractCompanyInfo(originalText);

    // Create hash for data integrity
    const hash = CryptoJS.SHA256(
      originalText + Date.now().toString()
    ).toString();

    return {
      documentType,
      personalInfo,
      financialInfo,
      companyInfo,
      metadata: {
        extractedAt: new Date().toISOString(),
        confidence,
        originalText,
        hash,
      },
    };
  }

  private static detectDocumentType(text: string): string {
    // Score-based detection: count keyword hits per type
    const scores: Record<string, number> = {};
    for (const [type, keywords] of Object.entries(this.documentTypes)) {
      scores[type] = keywords.reduce(
        (acc, kw) => acc + (text.includes(kw.toLowerCase()) ? 1 : 0),
        0
      );
    }

    // Pick the highest score > 0
    const best = Object.entries(scores)
      .filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([t]) => t);

    if (best.length === 0) return "Unknown Document";

    // Tie-breaker: prioritize Driver License if present among top
    if (best.includes("Driver License")) return "Driver License";
    return best[0];
  }

  private static extractPersonalInfo(text: string) {
    return {
      name: this.extractFirst(text, this.patterns.name),
      email: this.extractFirst(text, this.patterns.email),
      phone: this.extractFirst(text, this.patterns.phone),
      address: this.extractFirst(text, this.patterns.address),
      dateOfBirth: this.extractFirst(text, this.patterns.dateOfBirth),
      idNumber: this.extractFirst(text, this.patterns.idNumber),
      nationality: this.extractNationality(text),
    };
  }

  private static extractFinancialInfo(text: string) {
    return {
      accountNumber: this.extractFirst(text, this.patterns.accountNumber),
      sortCode: this.extractFirst(text, this.patterns.sortCode),
      iban: this.extractFirst(text, this.patterns.iban),
      creditScore: this.extractCreditScore(text),
      income: this.extractIncome(text),
    };
  }

  private static extractCompanyInfo(text: string) {
    return {
      companyName: this.extractCompanyName(text),
      registrationNumber: this.extractFirst(
        text,
        this.patterns.registrationNumber
      ),
      taxId: this.extractFirst(text, this.patterns.taxId),
      industry: this.extractIndustry(text),
    };
  }

  private static extractFirst(
    text: string,
    pattern: RegExp
  ): string | undefined {
    const matches = text.match(pattern);
    return matches ? matches[0] : undefined;
  }

  private static extractNationality(text: string): string | undefined {
    const nationalities = [
      "british",
      "american",
      "canadian",
      "australian",
      "german",
      "french",
      "indian",
      "chinese",
    ];
    const found = nationalities.find((nat) => text.toLowerCase().includes(nat));
    return found ? found.charAt(0).toUpperCase() + found.slice(1) : undefined;
  }

  private static extractCreditScore(text: string): string | undefined {
    const scoreMatch = text.match(/credit\s+score[:\s]+(\d{3})/i);
    return scoreMatch ? scoreMatch[1] : undefined;
  }

  private static extractIncome(text: string): string | undefined {
    const incomeMatch = text.match(/(?:annual\s+)?income[:\s]+[£$€]?([\d,]+)/i);
    return incomeMatch ? incomeMatch[1] : undefined;
  }

  private static extractCompanyName(text: string): string | undefined {
    const companyMatch = text.match(
      /([A-Z][a-z\s&]+(?:Ltd|LLC|Inc|Corp|Limited|Corporation))/
    );
    return companyMatch ? companyMatch[1] : undefined;
  }

  private static extractIndustry(text: string): string | undefined {
    const industries = [
      "technology",
      "finance",
      "healthcare",
      "education",
      "retail",
      "manufacturing",
      "consulting",
    ];
    const found = industries.find((ind) => text.toLowerCase().includes(ind));
    return found ? found.charAt(0).toUpperCase() + found.slice(1) : undefined;
  }
}
