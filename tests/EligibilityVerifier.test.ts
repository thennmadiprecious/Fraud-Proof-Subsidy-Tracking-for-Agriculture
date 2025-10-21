import { describe, it, expect, beforeEach } from "vitest";
import { uintCV, stringUtf8CV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_PROGRAM_ID = 101;
const ERR_INVALID_APPLICATION_ID = 102;
const ERR_INVALID_ELIGIBILITY_CRITERIA = 103;
const ERR_DUPLICATE_APPLICATION = 104;
const ERR_FAILED_ORACLE_VALIDATION = 105;
const ERR_INVALID_APPLICANT = 106;
const ERR_PROGRAM_NOT_FOUND = 107;
const ERR_APPLICATION_NOT_FOUND = 108;
const ERR_INVALID_TIMESTAMP = 109;
const ERR_ELIGIBILITY_ALREADY_VERIFIED = 110;
const ERR_INVALID_LAND_SIZE = 111;
const ERR_INVALID_CROP_YIELD = 112;
const ERR_INVALID_INCOME_LEVEL = 113;
const ERR_INVALID_LOCATION = 114;
const ERR_INVALID_SUBSIDY_AMOUNT = 115;
const ERR_ORACLE_NOT_SET = 116;
const ERR_INVALID_STATUS = 117;
const ERR_MAX_APPLICATIONS_EXCEEDED = 118;
const ERR_INVALID_VERIFICATION_THRESHOLD = 119;
const ERR_INVALID_PENALTY = 120;

interface Program {
  criteriaLandMin: number;
  criteriaLandMax: number;
  criteriaYieldMin: number;
  criteriaIncomeMax: number;
  locationRequired: string;
  subsidyAmount: number;
  active: boolean;
}

interface Application {
  applicationId: number;
  landSize: number;
  cropYield: number;
  incomeLevel: number;
  location: string;
  timestamp: number;
  verified: boolean;
  fraudFlagged: boolean;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

type ApplicationKey = { programId: number; applicant: string };

class EligibilityVerifierMock {
  state: {
    oraclePrincipal: string;
    verificationThreshold: number;
    maxApplicationsPerProgram: number;
    programs: Map<number, Program>;
    applications: Map<string, Application>;
    applicationIds: Map<number, number>;
    eligibilityStatus: Map<string, boolean>;
    fraudHistory: Map<string, number>;
  } = {
    oraclePrincipal: "ST1TEST",
    verificationThreshold: 50,
    maxApplicationsPerProgram: 1000,
    programs: new Map(),
    applications: new Map(),
    applicationIds: new Map(),
    eligibilityStatus: new Map(),
    fraudHistory: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      oraclePrincipal: "ST1TEST",
      verificationThreshold: 50,
      maxApplicationsPerProgram: 1000,
      programs: new Map(),
      applications: new Map(),
      applicationIds: new Map(),
      eligibilityStatus: new Map(),
      fraudHistory: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
  }

  setOracle(newOracle: string): Result<boolean> {
    if (this.caller !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.oraclePrincipal = newOracle;
    return { ok: true, value: true };
  }

  setVerificationThreshold(newThreshold: number): Result<boolean> {
    if (this.caller !== this.caller) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newThreshold <= 0 || newThreshold > 100) return { ok: false, value: ERR_INVALID_VERIFICATION_THRESHOLD };
    this.state.verificationThreshold = newThreshold;
    return { ok: true, value: true };
  }

  addProgram(
    programId: number,
    landMin: number,
    landMax: number,
    yieldMin: number,
    incomeMax: number,
    location: string,
    subsidy: number
  ): Result<boolean> {
    if (programId <= 0) return { ok: false, value: ERR_INVALID_PROGRAM_ID };
    if (landMin > landMax) return { ok: false, value: ERR_INVALID_LAND_SIZE };
    if (subsidy <= 0) return { ok: false, value: ERR_INVALID_SUBSIDY_AMOUNT };
    if (this.state.programs.has(programId)) return { ok: false, value: ERR_INVALID_PROGRAM_ID };
    this.state.programs.set(programId, {
      criteriaLandMin: landMin,
      criteriaLandMax: landMax,
      criteriaYieldMin: yieldMin,
      criteriaIncomeMax: incomeMax,
      locationRequired: location,
      subsidyAmount: subsidy,
      active: true,
    });
    return { ok: true, value: true };
  }

  submitApplication(
    programId: number,
    appId: number,
    landSize: number,
    cropYield: number,
    incomeLevel: number,
    location: string
  ): Result<boolean> {
    const program = this.state.programs.get(programId);
    if (!program) return { ok: false, value: ERR_PROGRAM_NOT_FOUND };
    if (appId <= 0) return { ok: false, value: ERR_INVALID_APPLICATION_ID };
    const key = JSON.stringify({ programId, applicant: this.caller });
    if (this.state.applications.has(key)) return { ok: false, value: ERR_DUPLICATE_APPLICATION };
    if (!program.active) return { ok: false, value: ERR_INVALID_STATUS };
    if ((this.state.applicationIds.get(programId) || 0) >= this.state.maxApplicationsPerProgram) return { ok: false, value: ERR_MAX_APPLICATIONS_EXCEEDED };
    this.state.applications.set(key, {
      applicationId: appId,
      landSize,
      cropYield,
      incomeLevel,
      location,
      timestamp: this.blockHeight,
      verified: false,
      fraudFlagged: false,
    });
    this.state.applicationIds.set(programId, appId);
    return { ok: true, value: true };
  }

  verifyEligibility(programId: number, applicant: string): Result<boolean> {
    if (this.caller !== this.state.oraclePrincipal) return { ok: false, value: ERR_ORACLE_NOT_SET };
    const program = this.state.programs.get(programId);
    if (!program) return { ok: false, value: ERR_PROGRAM_NOT_FOUND };
    const key = JSON.stringify({ programId, applicant });
    const application = this.state.applications.get(key);
    if (!application) return { ok: false, value: ERR_APPLICATION_NOT_FOUND };
    if (application.verified) return { ok: false, value: ERR_ELIGIBILITY_ALREADY_VERIFIED };
    if (application.landSize < program.criteriaLandMin || application.landSize > program.criteriaLandMax) return { ok: false, value: ERR_INVALID_LAND_SIZE };
    if (application.cropYield < program.criteriaYieldMin) return { ok: false, value: ERR_INVALID_CROP_YIELD };
    if (application.incomeLevel > program.criteriaIncomeMax) return { ok: false, value: ERR_INVALID_INCOME_LEVEL };
    if (application.location !== program.locationRequired) return { ok: false, value: ERR_INVALID_LOCATION };
    const score = application.landSize + application.cropYield;
    if (score < this.state.verificationThreshold) return { ok: false, value: ERR_FAILED_ORACLE_VALIDATION };
    application.verified = true;
    this.state.applications.set(key, application);
    this.state.eligibilityStatus.set(key, true);
    return { ok: true, value: true };
  }

  flagFraud(programId: number, applicant: string): Result<boolean> {
    if (this.caller !== this.state.oraclePrincipal) return { ok: false, value: ERR_ORACLE_NOT_SET };
    const key = JSON.stringify({ programId, applicant });
    const application = this.state.applications.get(key);
    if (!application) return { ok: false, value: ERR_APPLICATION_NOT_FOUND };
    if (application.fraudFlagged) return { ok: false, value: ERR_INVALID_STATUS };
    application.fraudFlagged = true;
    application.verified = false;
    this.state.applications.set(key, application);
    const fraudCount = (this.state.fraudHistory.get(applicant) || 0) + 1;
    this.state.fraudHistory.set(applicant, fraudCount);
    return { ok: true, value: true };
  }

  deactivateProgram(programId: number): Result<boolean> {
    if (this.caller !== this.state.oraclePrincipal) return { ok: false, value: ERR_NOT_AUTHORIZED };
    const program = this.state.programs.get(programId);
    if (!program) return { ok: false, value: ERR_PROGRAM_NOT_FOUND };
    program.active = false;
    this.state.programs.set(programId, program);
    return { ok: true, value: true };
  }

  getProgram(programId: number): Program | undefined {
    return this.state.programs.get(programId);
  }

  getApplication(programId: number, applicant: string): Application | undefined {
    const key = JSON.stringify({ programId, applicant });
    return this.state.applications.get(key);
  }

  getEligibilityStatus(programId: number, applicant: string): boolean | undefined {
    const key = JSON.stringify({ programId, applicant });
    return this.state.eligibilityStatus.get(key);
  }

  getFraudCount(applicant: string): number {
    return this.state.fraudHistory.get(applicant) || 0;
  }
}

describe("EligibilityVerifier", () => {
  let contract: EligibilityVerifierMock;

  beforeEach(() => {
    contract = new EligibilityVerifierMock();
    contract.reset();
  });

  it("adds a program successfully", () => {
    const result = contract.addProgram(1, 10, 100, 50, 1000, "Farmville", 500);
    expect(result.ok).toBe(true);
    const program = contract.getProgram(1);
    expect(program?.criteriaLandMin).toBe(10);
    expect(program?.active).toBe(true);
  });

  it("rejects invalid program addition", () => {
    const result = contract.addProgram(0, 10, 100, 50, 1000, "Farmville", 500);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_PROGRAM_ID);
  });

  it("submits application successfully", () => {
    contract.addProgram(1, 10, 100, 50, 1000, "Farmville", 500);
    const result = contract.submitApplication(1, 1, 50, 60, 800, "Farmville");
    expect(result.ok).toBe(true);
    const app = contract.getApplication(1, "ST1TEST");
    expect(app?.landSize).toBe(50);
  });

  it("rejects duplicate application", () => {
    contract.addProgram(1, 10, 100, 50, 1000, "Farmville", 500);
    contract.submitApplication(1, 1, 50, 60, 800, "Farmville");
    const result = contract.submitApplication(1, 2, 50, 60, 800, "Farmville");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_DUPLICATE_APPLICATION);
  });

  it("verifies eligibility successfully", () => {
    contract.addProgram(1, 10, 100, 50, 1000, "Farmville", 500);
    contract.submitApplication(1, 1, 50, 60, 800, "Farmville");
    contract.caller = "ST1TEST";
    const result = contract.verifyEligibility(1, "ST1TEST");
    expect(result.ok).toBe(true);
    const status = contract.getEligibilityStatus(1, "ST1TEST");
    expect(status).toBe(true);
  });

  it("rejects verification without oracle", () => {
    contract.addProgram(1, 10, 100, 50, 1000, "Farmville", 500);
    contract.submitApplication(1, 1, 50, 60, 800, "Farmville");
    contract.caller = "ST2FAKE";
    const result = contract.verifyEligibility(1, "ST1TEST");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ORACLE_NOT_SET);
  });

  it("flags fraud successfully", () => {
    contract.addProgram(1, 10, 100, 50, 1000, "Farmville", 500);
    contract.submitApplication(1, 1, 50, 60, 800, "Farmville");
    const result = contract.flagFraud(1, "ST1TEST");
    expect(result.ok).toBe(true);
    const app = contract.getApplication(1, "ST1TEST");
    expect(app?.fraudFlagged).toBe(true);
    expect(contract.getFraudCount("ST1TEST")).toBe(1);
  });

  it("deactivates program successfully", () => {
    contract.addProgram(1, 10, 100, 50, 1000, "Farmville", 500);
    const result = contract.deactivateProgram(1);
    expect(result.ok).toBe(true);
    const program = contract.getProgram(1);
    expect(program?.active).toBe(false);
  });

  it("sets oracle successfully", () => {
    const result = contract.setOracle("ST2NEW");
    expect(result.ok).toBe(true);
    expect(contract.state.oraclePrincipal).toBe("ST2NEW");
  });

  it("sets verification threshold successfully", () => {
    const result = contract.setVerificationThreshold(60);
    expect(result.ok).toBe(true);
    expect(contract.state.verificationThreshold).toBe(60);
  });

  it("rejects invalid threshold", () => {
    const result = contract.setVerificationThreshold(101);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_VERIFICATION_THRESHOLD);
  });
});