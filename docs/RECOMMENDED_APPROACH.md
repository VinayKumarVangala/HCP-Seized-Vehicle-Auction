# RECOMMENDED_APPROACH.md
# Engineering & Implementation Strategy
## Unclaimed Vehicle Auction Management System — Hyderabad City Police

**Document Type:** Technical Recommendation & Phased Implementation Specification  
**Project:** Unclaimed Vehicle Auction Management System  
**Department:** Hyderabad City Police, Telangana  
**Prerequisite:** `CASE_STUDY.md`  
**Target Audience:** AI IDE, Software Engineers, Technical Architects and Project Maintainers  
**Implementation Approach:** Incremental Enhancement of Existing Application

---

# 1. Purpose of This Document

This document defines the recommended engineering approach for transforming the existing Unclaimed Vehicle Auction Management System prototype into a reliable, maintainable and production-ready departmental application.

The existing application must be enhanced based on the operational requirements documented in `CASE_STUDY.md`.

The purpose is not to introduce an entirely new application or unnecessarily replace existing implementations.

Instead, the development process must:

1. Understand the current prototype.
2. Identify functional and architectural gaps.
3. Establish a reliable domain and database architecture.
4. Implement the actual departmental workflows.
5. Introduce controlled workflow transitions.
6. Support departmental permissions and approvals.
7. Implement document management and dynamic reporting.
8. Ensure historical traceability and data integrity.
9. Validate the application through comprehensive testing.
10. Prepare the system for secure departmental deployment.

## 1.1 Source-of-Truth Hierarchy

The AI IDE must distinguish between different sources of requirements.

Use the following hierarchy:

| Priority | Source | Purpose |
|---|---|---|
| 1 | Current departmental orders and approved SOPs | Authoritative operational and legal requirements |
| 2 | `CASE_STUDY.md` | Documented departmental scenario and functional requirements |
| 3 | `RECOMMENDED_APPROACH.md` | Recommended technical implementation and engineering practices |
| 4 | Existing application | Current implementation and reusable functionality |
| 5 | Engineering conventions | General software development recommendations |

When these sources conflict, do not silently choose one.

Document the conflict, identify the affected functionality and request clarification before implementing a potentially incorrect legal or departmental rule.

## 1.2 Mandatory Implementation Principle

**Enhance the existing application instead of rebuilding it.**

Preserve existing functionality, dependencies, design conventions and working implementations wherever appropriate.

A technology change, architectural replacement or major refactoring must be justified by an identified technical limitation.

---

# 2. Overall Engineering Strategy

The application should be developed using an incremental, domain-oriented approach.

The recommended sequence is:

```text
EXISTING PROTOTYPE
       |
       v
REPOSITORY ANALYSIS
       |
       v
REQUIREMENTS GAP ANALYSIS
       |
       v
DOMAIN & DATA ARCHITECTURE
       |
       v
CORE VEHICLE MANAGEMENT
       |
       v
VERIFICATION & NOTICE WORKFLOW
       |
       v
UNCLAIMED PROCESSING
       |
       v
PROCLAMATION & OWNERSHIP CLAIMS
       |
       v
RTO INSPECTION & CERTIFICATION
       |
       v
AUCTION APPROVAL & EXECUTION
       |
       v
REPORTING & DOCUMENT GENERATION
       |
       v
SECURITY & PRODUCTION HARDENING
       |
       v
DEPARTMENTAL DEPLOYMENT
```

Each stage must be independently implemented, tested and documented before proceeding to dependent functionality.

## 2.1 Recommended Development Principles

Follow these engineering principles throughout development:

- Incremental development.
- Separation of concerns.
- Single responsibility principle.
- Domain-driven design principles where appropriate.
- Modular architecture.
- Database normalization.
- Reusable components and services.
- Explicit state-transition management.
- Least-privilege authorization.
- Secure-by-design development.
- Auditability and traceability.
- Defensive programming.
- Test-driven development where appropriate.
- Backward-compatible database migrations.
- Documentation as part of implementation.

Do not introduce unnecessary abstractions or enterprise patterns that complicate an otherwise simple implementation.

---

# 3. Phase 00 — Existing Prototype Discovery and Assessment

**Priority:** Critical  
**Dependency:** Existing repository  
**Objective:** Understand the current application before making modifications.

This phase is mandatory.

The AI IDE must not immediately begin creating screens, database models or new modules without understanding the existing implementation.

## Step 00.1 — Repository Structure Analysis

Inspect the complete project structure.

Identify:

- Frontend application.
- Backend application.
- Database configuration.
- Authentication system.
- API structure.
- Shared components.
- Utilities.
- Static assets.
- Document storage.
- Environment configuration.
- Existing deployment configuration.
- Tests and scripts.

Identify the existing technology stack and versions.

Do not assume a particular framework or database.

## Step 00.2 — Existing Functionality Assessment

Inspect every existing screen and functional module.

Document:

- Dashboard functionality.
- Vehicle registration.
- Vehicle details.
- Tables and filters.
- Forms and validation.
- User management.
- Workflow actions.
- Document uploads.
- Reports and exports.
- Existing status management.
- Navigation and permissions.

Identify whether each feature is:

- Fully implemented.
- Partially implemented.
- UI-only.
- Using mock data.
- Using hardcoded values.
- Connected to actual backend services.
- Incomplete or broken.

## Step 00.3 — Database Assessment

Examine:

- Existing entities.
- Table relationships.
- Primary and foreign keys.
- Unique constraints.
- Indexes.
- Data types.
- Existing status fields.
- Historical records.
- Database migrations.

Identify data duplication and incorrect entity relationships.

## Step 00.4 — API and Backend Assessment

Inspect:

- Existing API routes.
- Request and response structures.
- Authentication middleware.
- Authorization checks.
- Validation mechanisms.
- Error handling.
- Database operations.
- File upload endpoints.
- Export functionality.

Identify frontend-only business rules that should be enforced by the backend.

## Step 00.5 — Design and UX Assessment

Review:

- Navigation structure.
- Page consistency.
- Forms.
- Dialogs.
- Tables.
- Dashboard layouts.
- Responsive behaviour.
- Accessibility.
- Loading and empty states.
- Error feedback.

Retain the existing visual language unless an identified usability problem requires changes.

## Step 00.6 — Requirements Gap Analysis

Compare the current implementation against `CASE_STUDY.md`.

Create a requirements traceability matrix.

Recommended structure:

| Requirement ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-001 | Vehicle registration | Partial | Missing custody tracking | High | Extend vehicle model |
| REQ-002 | TGPAU verification | Missing | No verification workflow | High | Add verification module |
| REQ-003 | Three notices | Partial | No individual notice history | Critical | Introduce notice entity |
| REQ-004 | Proclamation | Missing | No consolidated proceedings | High | Add proclamation batches |
| REQ-005 | Ownership claims | Missing | No claim workflow | Critical | Add claim management |
| REQ-006 | RTO classification | Missing | No certification records | High | Add inspection module |
| REQ-007 | Auction phases | Partial | No carry-forward history | High | Add auction phase management |

The table is illustrative. Populate it using the actual repository.

## Step 00.7 — Assessment Deliverables

Create or update:

- `docs/architecture/EXISTING_ARCHITECTURE.md`
- `docs/analysis/PROTOTYPE_ASSESSMENT.md`
- `docs/analysis/REQUIREMENTS_GAP_MATRIX.md`
- `docs/analysis/TECHNICAL_DEBT.md`
- `docs/analysis/IMPLEMENTATION_ROADMAP.md`

### Acceptance Criteria

- Entire repository has been examined.
- Existing functionality is documented.
- Current architecture is understood.
- Database limitations are identified.
- Existing and required features are compared.
- Technical risks are documented.
- No existing functionality has been unnecessarily modified.

**Phase completion gate:** Obtain approval of the assessment before beginning major architectural changes.

---

# 4. Phase 01 — Domain Architecture and Database Design

**Priority:** Critical  
**Dependency:** Phase 00  
**Objective:** Establish a reliable data architecture representing the actual departmental process.

This phase forms the foundation for every subsequent module.

The application must not be designed around individual UI screens.

It must be designed around the actual entities, relationships and lifecycle of a vehicle.

## Step 01.1 — Establish Core Domain Entities

The following entities are recommended.

### A. Vehicle

The permanent identity of every vehicle.

Suggested attributes:

- Vehicle ID.
- Registration number.
- Chassis number.
- Engine number.
- TR number.
- Manufacturer.
- Model.
- Vehicle category.
- Colour.
- Registration information.
- Current lifecycle status.
- Creation timestamp.
- Last modification timestamp.

### B. Vehicle Collection / Seizure Record

Maintains the initial custody and collection information.

Attributes:

- Collection ID.
- Vehicle ID.
- Source department.
- Police station.
- Collection date.
- Seizure reason.
- Case reference.
- Collecting officer.
- Storage location.
- Seizure memo reference.

Keep collection records separate from the permanent vehicle identity so that subsequent custody transfers and corrections remain traceable.

### C. TGPAU Verification

Maintains verification history.

Attributes:

- Verification ID.
- Vehicle ID.
- Search identifiers.
- Verification date.
- Verified officer.
- Result.
- Related case references.
- Clearance status.
- Supporting documents.

### D. Notice

Each notice must be an independent record.

Attributes:

- Notice ID.
- Vehicle ID.
- Notice sequence.
- Notice number.
- Issue date.
- Service date.
- Delivery method.
- Service status.
- Response status.
- Response date.
- Acknowledgement.
- Remarks.

A vehicle must have a relationship with multiple notice records.

### E. Unclaimed Classification

Maintains the departmental recommendation and decision.

Attributes:

- Classification ID.
- Vehicle ID.
- Recommendation date.
- Responsible authority.
- Eligibility result.
- Decision reference.
- Remarks.

### F. Proclamation Batch

Represents a consolidated departmental proceeding.

Attributes:

- Proclamation batch ID.
- Batch reference.
- Submission date.
- CP approval status.
- Approval reference.
- Proclamation order number.
- Order date.
- Publication date.
- Press note reference.
- Claim-period commencement date.
- Claim-period deadline.

A separate mapping entity must associate multiple vehicles with one proclamation batch.

### G. Ownership Claim

Maintains individual claimant information and the associated proceedings.

Attributes:

- Claim ID.
- Vehicle ID.
- Claimant information.
- Claim submission date.
- Claim type.
- Document verification status.
- Police station verification.
- Committee decision.
- DCP approval.
- Return authorization.
- Handover status.

Support multiple claim records where disputes or multiple claimants arise.

### H. RTO Inspection

Attributes:

- Inspection ID.
- Vehicle ID.
- Forwarding reference.
- Inspection date.
- Inspector.
- Inspection findings.
- Classification.
- Certificate number.
- Certificate date.
- Supporting certificate.

### I. Auction Proposal

Attributes:

- Proposal ID.
- Proposal reference.
- Submission date.
- Vehicle selection.
- Approval status.
- CP approval reference.
- Decision date.
- Remarks.

### J. Auction Event

Attributes:

- Auction ID.
- Auction reference.
- Auction phase.
- Auction date.
- Venue.
- Publication details.
- Auction status.

### K. Auction Vehicle / Auction Lot

Represents the association between an auction event and an individual vehicle.

Attributes:

- Auction lot ID.
- Auction ID.
- Vehicle ID.
- Reserve price, if applicable.
- Final bid.
- Bidder details.
- Auction outcome.
- Payment status.
- Handover status.

A vehicle can participate in multiple auction events over time, but each participation must be recorded separately.

### L. Vehicle Custody Transfer

Maintains physical movement history.

Attributes:

- Transfer ID.
- Vehicle ID.
- Previous custodian.
- New custodian.
- Previous location.
- New location.
- Transfer date.
- Authorized by.
- Receiving acknowledgement.

### M. Document Repository

Maintains document metadata and associations.

Attributes:

- Document ID.
- Document type.
- Related entity.
- Related entity ID.
- File reference.
- File name.
- MIME type.
- Upload date.
- Uploaded by.
- Document version.
- Verification status.

### N. Audit Event

Maintains application activity history.

Attributes:

- Audit ID.
- User ID.
- Entity type.
- Entity ID.
- Operation.
- Previous values.
- New values.
- Timestamp.
- IP/session metadata, where authorized.
- Reason.

## Step 01.2 — Establish Entity Relationships

Recommended logical relationships:

```text
VEHICLE
  |
  +---- COLLECTION RECORDS
  |
  +---- TGPAU VERIFICATIONS
  |
  +---- NOTICES
  |
  +---- UNCLAIMED CLASSIFICATION
  |
  +---- PROCLAMATION BATCH MAPPING
  |
  +---- OWNERSHIP CLAIMS
  |
  +---- RTO INSPECTIONS
  |
  +---- AUCTION LOTS
  |
  +---- CUSTODY TRANSFERS
  |
  +---- DOCUMENTS
  |
  +---- AUDIT EVENTS

PROCLAMATION BATCH
  |
  +---- MULTIPLE VEHICLES

AUCTION PROPOSAL
  |
  +---- MULTIPLE VEHICLES

AUCTION EVENT
  |
  +---- MULTIPLE AUCTION LOTS
             |
             +---- VEHICLE
```

The actual implementation should use appropriate foreign keys and join tables.

## Step 01.3 — Separate Operational Statuses

Do not implement the entire lifecycle using one manually editable status field.

Maintain separate workflow states.

Recommended status domains:

- Vehicle lifecycle status.
- Verification status.
- Notice status.
- Unclaimed eligibility status.
- Proclamation status.
- Claim status.
- RTO inspection status.
- Auction approval status.
- Auction lot status.
- Payment status.
- Handover status.

The overall lifecycle status should be derived or updated through controlled backend transitions.

## Step 01.4 — Database Integrity

Implement:

- Primary keys.
- Foreign keys.
- Unique constraints.
- Appropriate indexes.
- Check constraints where suitable.
- Transactions.
- Referential integrity.
- Soft deletion only where justified.
- Historical record preservation.

Do not delete completed departmental proceedings merely because a vehicle has been closed.

## Step 01.5 — Database Documentation

Create:

- `docs/architecture/DATABASE_DESIGN.md`
- `docs/architecture/ER_DIAGRAM.md`
- `docs/architecture/WORKFLOW_STATES.md`
- `docs/architecture/DATA_DICTIONARY.md`

### Acceptance Criteria

- All major domain entities are defined.
- Relationships are documented.
- Vehicle identity is permanent.
- Historical records are preserved.
- Multiple proclamation and auction relationships are supported.
- Database migrations are available.
- No duplicate vehicle records are created by workflow transitions.

**Phase completion gate:** Review the ER diagram, entity definitions and lifecycle model before implementing dependent modules.

---

# 5. Phase 02 — Core Vehicle Registry and Department Management

**Priority:** Critical  
**Dependency:** Phase 01  
**Objective:** Implement centralized vehicle registration and departmental record management.

## Step 02.1 — Department Management

Create configurable departments:

- Traffic Police.
- Law & Order Police.

The source category for abandoned vehicle identification must also be supported.

Avoid hardcoding individual police stations into frontend components.

## Step 02.2 — Police Station Management

Maintain:

- Police station name.
- Station code.
- Department association.
- Jurisdiction information, where required.
- Active/inactive status.

## Step 02.3 — Vehicle Registration Interface

Implement a registration form with logical sections.

**Section A — Vehicle Identification**

- Registration number.
- Chassis number.
- Engine number.
- TR number.
- Vehicle category.
- Manufacturer and model.
- Colour.

**Section B — Collection Information**

- Collection date.
- Source department.
- Police station.
- Collection reason.
- Case reference.
- Collecting authority.

**Section C — Custody Information**

- Current storage location.
- Responsible police station.
- Custodian details.

**Section D — Attachments**

- Vehicle photographs.
- Seizure memo.
- Supporting documents.

## Step 02.4 — Validation

Implement:

- Required-field validation.
- Identifier format validation.
- Duplicate vehicle detection.
- Duplicate chassis/engine warnings.
- Date validation.
- Document validation.

Do not automatically reject potentially legitimate records merely because a registration number is missing or an identifier is unavailable.

Allow authorized incomplete-record handling with explicit reasons.

## Step 02.5 — Vehicle Details Page

Create a detailed vehicle profile.

Recommended sections:

1. Vehicle overview.
2. Collection information.
3. Current custody.
4. TGPAU verification.
5. Notice history.
6. Unclaimed classification.
7. Proclamation history.
8. Ownership claims.
9. RTO inspection.
10. Auction history.
11. Documents.
12. Activity and audit timeline.

## Step 02.6 — Search and Filtering

Support searching by:

- Vehicle ID.
- Registration number.
- Chassis number.
- Engine number.
- TR number.

Support filtering by:

- Source department.
- Police station.
- Vehicle category.
- Registration date.
- Lifecycle status.

### Acceptance Criteria

- Vehicle registration works end-to-end.
- Vehicle records are uniquely identifiable.
- Duplicate records are appropriately detected.
- Vehicle details are accessible.
- Department and police station filtering works.
- Historical information is not lost.

---

# 6. Phase 03 — TGPAU Verification and Notice Management

**Priority:** Critical  
**Dependency:** Phase 02  
**Objective:** Implement verification tracking and the prescribed three-notice process.

## Step 03.1 — TGPAU Verification Interface

Provide a dedicated verification section in the vehicle profile.

Allow the officer to record:

- Search identifiers.
- Date of verification.
- Verification result.
- Reference details.
- Related case information.
- Responsible officer.
- Supporting evidence.

The system should not claim that a live TGPAU search has been performed unless an authorized integration actually exists.

## Step 03.2 — Verification Review

Implement the following states:

- Pending.
- Clear.
- Record Found.
- Inconclusive.
- Further Verification Required.
- Clearance Recorded.

Provide appropriate permissions for recording and approving verification findings.

## Step 03.3 — Notice Scheduling Engine

Implement a notice scheduler.

Suggested initial business configuration:

- First notice: Initial issuance.
- Second notice: Seven days after first notice.
- Third notice: Seven days after second notice.

The actual scheduling basis must be confirmed by the department.

Use a configurable scheduling service instead of hardcoding intervals in multiple frontend components.

## Step 03.4 — Individual Notice Records

Allow officers to:

- Generate or upload notices.
- Record issue dates.
- Record service dates.
- Record delivery methods.
- Upload acknowledgement.
- Record delivery failure.
- Record owner responses.

## Step 03.5 — Response Handling

If an owner responds:

1. Record the response.
2. Stop automatic unclaimed eligibility.
3. Initiate ownership-claim processing.
4. Notify the responsible officer.
5. Preserve the existing notice history.

## Step 03.6 — Deadline Monitoring

Provide pending-notice queues.

Identify:

- First notice due.
- Second notice due.
- Third notice due.
- Service confirmation pending.
- Response evaluation pending.

Do not treat the scheduler's due date as proof that a notice was served.

## Step 03.7 — Eligibility Evaluation

Implement a backend eligibility service.

It must verify:

- Verification requirements satisfied.
- Required notices recorded.
- Service conditions satisfied.
- Applicable response period completed.
- No unresolved claim.
- No active legal or administrative hold.

### Acceptance Criteria

- Verification history is maintained.
- Notice records are independent.
- Scheduling is configurable.
- Failed service is distinguishable from successful service.
- Owner responses interrupt automatic progression.
- Unclaimed eligibility is validated on the backend.

---

# 7. Phase 04 — Unclaimed Register and Proclamation Management

**Priority:** High  
**Dependency:** Phase 03  
**Objective:** Support consolidation of eligible vehicles and CP proclamation proceedings.

## Step 04.1 — Unclaimed Vehicle Register

Create a dedicated register showing vehicles eligible for unclaimed processing.

Provide:

- Vehicle identification.
- Source department.
- Police station.
- Verification result.
- Notice completion.
- Eligibility date.
- Current status.

## Step 04.2 — Bulk Vehicle Selection

Allow authorized users to select multiple eligible vehicles.

Provide filters by:

- Police station.
- Department.
- Collection date.
- Eligibility date.
- Vehicle category.

## Step 04.3 — Proclamation Batch Creation

Create a new proclamation batch.

Allow multiple vehicles from different police stations to be included.

Before creating the batch, validate the eligibility of every selected vehicle.

Prevent duplicate inclusion in incompatible active proceedings.

## Step 04.4 — Consolidated Document Generation

Generate the consolidated vehicle list using the actual database records.

Support:

- Vehicle details.
- Station details.
- Department details.
- Required identification fields.
- Batch reference.

## Step 04.5 — CP Submission

Record:

- Submission date.
- Submission reference.
- Submitted by.
- Supporting documents.
- Current approval status.

## Step 04.6 — Proclamation Order

After the required approval, record:

- Order number.
- Order date.
- Issuing authority.
- Document reference.

## Step 04.7 — Press Note and Publication

Maintain:

- Press note reference.
- Publication date.
- Publication channel.
- Public URL, where applicable.
- Supporting publication evidence.

The application should support preparation of publication documents, but actual publication should remain an authorized departmental action unless a formally approved integration is introduced.

## Step 04.8 — Claim Period Calculation

Calculate the applicable claim deadline.

Use:

- Recorded proclamation/publication reference.
- Departmentally confirmed commencement event.
- Configurable duration.
- Approved date-calculation rules.

Maintain both the source date and calculated deadline.

Do not silently change deadlines after publication.

Any correction must be authorized and audited.

### Acceptance Criteria

- Multiple vehicles can be consolidated.
- Every vehicle retains its batch association.
- CP submissions are traceable.
- Proclamation references are maintained.
- Publication evidence is recorded.
- Claim deadlines are calculated consistently.

---

# 8. Phase 05 — Ownership Claim Management

**Priority:** Critical  
**Dependency:** Phase 04  
**Objective:** Implement the complete owner-claim verification and vehicle-return process.

## Step 05.1 — Claim Registration

Provide an interface for registering claims against a vehicle.

Maintain:

- Claimant details.
- Claim type.
- Submission date.
- Contact information.
- Vehicle ID.
- Supporting documents.

Collect only the information required by the approved departmental process.

## Step 05.2 — Document Verification

Allow the concerned police station to:

- Review uploaded documents.
- Mark documents as verified.
- Request additional documents.
- Record discrepancies.
- Record verification remarks.

## Step 05.3 — Committee Forwarding

Generate a claim forwarding record.

Maintain:

- Committee reference.
- Forwarding date.
- Documents submitted.
- Responsible officer.
- Current decision status.

## Step 05.4 — Committee Decision

Support:

- Under Review.
- Additional Information Required.
- Recommended for Approval.
- Rejected.
- Decision Pending.

The actual decision and delegated authority must follow the approved departmental process.

## Step 05.5 — DCP Approval

Implement an authorized approval workflow.

Maintain:

- DCP reference.
- Decision date.
- Decision.
- Remarks.
- Supporting order.

## Step 05.6 — Vehicle Return

If approved:

1. Generate the required return authorization.
2. Record the communication to the concerned police station.
3. Record physical vehicle receipt.
4. Record owner verification.
5. Record handover.
6. Upload acknowledgement.
7. Close the applicable vehicle workflow.

## Step 05.7 — Claim Exceptions

Support:

- Multiple claimants.
- Ownership disputes.
- Incomplete documentation.
- Rejected claims.
- Claims received after the prescribed period.
- Claims submitted after auction scheduling.
- Claims submitted after auction approval.

Where required, provide a controlled hold mechanism.

The system must not decide legal ownership disputes.

### Acceptance Criteria

- Claim records are independent of vehicle records.
- Claim decisions are traceable.
- DCP approval is enforced according to permissions.
- Approved claims can initiate vehicle return.
- Handover documentation is maintained.
- Disputes and exceptions do not silently disappear from the workflow.

---

# 9. Phase 06 — RTO Inspection and Classification

**Priority:** High  
**Dependency:** Phase 05  
**Objective:** Manage forwarding, inspection, certification and classification of vehicles.

## Step 06.1 — Inspection-Eligible Vehicle List

Identify vehicles that have completed the applicable claim process and are eligible for RTO forwarding.

Exclude:

- Vehicles with unresolved ownership claims.
- Vehicles under legal hold.
- Vehicles with incomplete mandatory proceedings.

## Step 06.2 — RTO Forwarding Batch

Create a consolidated forwarding batch.

Maintain:

- Batch ID.
- Submission reference.
- Submission date.
- Included vehicles.
- Forwarding document.
- Receiving authority.

## Step 06.3 — Inspection Scheduling

Maintain inspection information where available.

Provide a status for pending and completed inspections.

## Step 06.4 — Inspection Result Recording

The authorized inspector or designated operator records:

- Inspection date.
- Inspector details.
- Findings.
- Vehicle condition.
- Classification.
- Certificate number.
- Certificate date.
- Supporting certificate.

## Step 06.5 — Classification Management

Support two principal classifications:

**Roadworthy**

The vehicle is certified for the applicable roadworthy auction process.

**Scrap**

The vehicle is certified as scrap and routed through the authorized disposal process.

## Step 06.6 — Classification Validation

Enforce the following:

- An inspection must exist before classification.
- A certificate must be recorded as required.
- Ordinary police-station users cannot modify RTO certification.
- Scrap vehicles cannot enter the roadworthy auction proposal.
- Roadworthy vehicles must still pass final auction approval.

### Acceptance Criteria

- Vehicles can be forwarded in batches.
- Inspection history is maintained.
- Certificates are stored and traceable.
- Scrap and roadworthy records are separate.
- Classification permissions are enforced.

---

# 10. Phase 07 — Auction Proposal and CP Approval

**Priority:** High  
**Dependency:** Phase 06  
**Objective:** Prepare and approve the final list of vehicles eligible for auction.

## Step 07.1 — Roadworthy Vehicle Consolidation

Retrieve vehicles with valid roadworthy classification and applicable clearances.

## Step 07.2 — Auction Proposal Creation

Create a proposal with:

- Proposal ID.
- Vehicle list.
- Inspection references.
- Submission date.
- Supporting documents.

## Step 07.3 — Proposal Validation

Verify:

- RTO classification.
- Certificate availability.
- Claim status.
- Proclamation details.
- Applicable departmental clearances.
- Absence of active holds.
- No incompatible auction allocation.

## Step 07.4 — CP Submission

Record submission details and relevant supporting documents.

## Step 07.5 — Approval Processing

Support:

- Pending.
- Approved.
- Rejected.
- Returned for Correction.

## Step 07.6 — Final Approved List

Generate the authorized vehicle list.

Only approved vehicles should become eligible for auction scheduling.

### Acceptance Criteria

- Roadworthy vehicles can be consolidated.
- Proposal records are traceable.
- Approval and rejection decisions are maintained.
- Vehicles cannot bypass mandatory inspection and approval.

---

# 11. Phase 08 — Auction Management and Subsequent Auction Phases

**Priority:** High  
**Dependency:** Phase 07  
**Objective:** Manage auction events, individual auction results, payment, handover and unsold vehicle carry-forward.

## Step 08.1 — Auction Event Creation

Create an auction event.

Maintain:

- Auction ID.
- Auction phase.
- Auction date.
- Venue.
- Auction notice reference.
- Publication details.

## Step 08.2 — Vehicle Allocation

Associate approved vehicles with the auction event.

Do not duplicate the permanent vehicle record.

## Step 08.3 — Auction Catalogue

Generate the auction catalogue using authorized vehicle information.

Provide printable and downloadable formats.

## Step 08.4 — Auction Results

Record each vehicle's outcome independently.

Supported results:

- Sold.
- Unsold.
- Withdrawn.
- On Hold.

## Step 08.5 — Bidder and Payment Details

For sold vehicles, maintain:

- Bidder identification.
- Final bid amount.
- Payment reference.
- Payment date.
- Payment status.

Restrict access to sensitive bidder information.

## Step 08.6 — Vehicle Handover

Record:

- Handover authorization.
- Handover date.
- Recipient verification.
- Acknowledgement.
- Supporting documents.

Do not close a sold vehicle until applicable payment and handover requirements are satisfied.

## Step 08.7 — Unsold Vehicle Identification

Automatically identify unsold lots after auction closure.

## Step 08.8 — Carry-Forward

Allow authorized personnel to move eligible unsold vehicles into another auction phase.

Maintain previous auction references and results.

## Step 08.9 — Auction History

The vehicle profile must display every auction in which the vehicle participated.

### Acceptance Criteria

- Multiple auction phases are supported.
- Each auction has an independent event record.
- Auction results are maintained per vehicle.
- Sold vehicles require payment and handover completion.
- Unsold vehicles can be carried forward without duplication.
- Previous auction history remains intact.

---

# 12. Phase 09 — Centralized Reporting and Document Generation

**Priority:** High  
**Dependency:** Core domain modules  
**Objective:** Eliminate repetitive manual data extraction and support official departmental reporting.

This should be implemented as a shared reporting service instead of building unrelated export logic in every module.

## Step 09.1 — Report Catalogue

Create predefined report categories.

Include:

1. Vehicle registration.
2. Department-wise vehicles.
3. Police station-wise vehicles.
4. TGPAU verification.
5. Notice history.
6. Unclaimed register.
7. Proclamation proceedings.
8. Ownership claims.
9. Claim-period expiry.
10. RTO forwarding.
11. Scrap classification.
12. Roadworthy classification.
13. Auction approval.
14. Auction catalogue.
15. Auction results.
16. Unsold vehicles.
17. Carry-forward records.
18. Final disposal.

## Step 09.2 — Dynamic Filtering

Support:

- Date range.
- Department.
- Police station.
- Vehicle category.
- Lifecycle status.
- Proclamation batch.
- Auction ID.
- Auction phase.
- Inspection classification.

## Step 09.3 — Column Selection

Allow authorized users to select the required columns.

Provide sensible default templates for frequently used official reports.

## Step 09.4 — Preview

Before export:

- Display record count.
- Display selected columns.
- Identify incomplete records.
- Identify duplicate entries where relevant.
- Show applied filters.
- Validate access permissions.

## Step 09.5 — Export Generation

Support:

**CSV:** Structured data exchange.

**XLSX:** Departmental spreadsheet processing.

**PDF:** Formal reports and document presentation.

## Step 09.6 — Official Document Templates

Maintain reusable templates for:

- Notice documents.
- Proclamation vehicle lists.
- CP forwarding letters.
- Press notes.
- Ownership claim forwarding.
- Committee proceedings.
- DCP approval records.
- RTO forwarding letters.
- Scrap vehicle lists.
- Roadworthy vehicle lists.
- Auction proposals.
- Auction catalogues.
- Auction proceedings.
- Handover records.

Templates must be based on approved departmental formats.

Do not invent official wording, letterheads, seals or approval signatures.

## Step 09.7 — Export Audit

Record:

- Exported by.
- Export date.
- Report category.
- Applied filters.
- Selected columns.
- Export format.
- Record count.

Protect exported files according to their data classification.

### Acceptance Criteria

- Reports are generated from actual records.
- Filters work consistently.
- Exported information matches the preview.
- Official templates are reusable.
- Unauthorized information is not exposed.
- Export history is traceable.

---

# 13. Phase 10 — Dashboard and Operational Monitoring

**Priority:** Medium to High  
**Dependency:** Core workflow modules

The dashboard should reflect operational progress rather than simply display decorative statistics.

## Step 10.1 — Overall Dashboard

Provide:

- Total registered vehicles.
- Vehicles by department.
- Vehicles by police station.
- Vehicles in each major lifecycle stage.
- Vehicles awaiting action.
- Vehicles completed.

## Step 10.2 — Workflow Dashboard

Display:

- TGPAU verification pending.
- Notices pending.
- Unclaimed eligibility pending.
- Proclamation pending.
- Active claim periods.
- Claims awaiting committee review.
- Claims awaiting DCP approval.
- RTO inspection pending.
- Auction proposal pending.
- Upcoming auctions.
- Unsold vehicles.

## Step 10.3 — Role-Specific Dashboard

Provide separate operational views for:

- Police Station Officers.
- Traffic Police.
- Law & Order Police.
- Committee members.
- DCP.
- CP Office.
- RTO Inspectors.
- Auction Administrators.

## Step 10.4 — Pending Action Queues

Every user should see the tasks they are authorized to process.

Examples:

- Notices requiring service updates.
- Claims awaiting document verification.
- Approvals awaiting action.
- Vehicles pending inspection.
- Vehicles awaiting auction allocation.

## Step 10.5 — Dashboard Navigation

Each statistic should navigate to the corresponding filtered register.

For example, selecting "RTO Inspection Pending" should open the relevant vehicle list.

### Acceptance Criteria

- Statistics reflect actual database records.
- Role-specific data access is enforced.
- Pending actions are actionable.
- Dashboard numbers can be traced to corresponding records.

---

# 14. Phase 11 — Role-Based Access Control and Security

**Priority:** Critical  
**Dependency:** Authentication and core application architecture

The application handles sensitive departmental information.

Security must be implemented at the backend and database-access layers, not merely through hiding frontend buttons.

## Step 11.1 — Define Roles

Recommended roles:

- System Administrator.
- Police Station Officer.
- Traffic Department Officer.
- Law & Order Officer.
- Unclaimed Vehicles Committee Member.
- DCP.
- CP Office User.
- RTO Inspector.
- Auction Administrator.
- Reporting Officer.

## Step 11.2 — Define Permissions

Create granular permissions such as:

- `vehicle:create`
- `vehicle:read`
- `vehicle:update`
- `vehicle:register`
- `verification:create`
- `verification:review`
- `notice:create`
- `notice:service_update`
- `unclaimed:recommend`
- `proclamation:create`
- `proclamation:approve`
- `claim:create`
- `claim:verify`
- `claim:approve`
- `rto:inspect`
- `rto:classify`
- `auction_proposal:create`
- `auction_proposal:approve`
- `auction:manage`
- `auction:close`
- `report:generate`
- `document:download`
- `audit:read`

These are illustrative permission identifiers. Align naming with the existing application's conventions.

## Step 11.3 — Scope-Based Access

A user should only access records within their authorized operational scope.

For example:

- A police station officer accesses authorized station records.
- A Traffic Department officer accesses authorized traffic-origin records.
- An RTO inspector accesses records assigned for inspection.
- CP Office users access the proceedings assigned to their authority.

## Step 11.4 — Approval Separation

Where departmental policy requires, the person preparing a proposal should not be the same person independently approving it.

Implement configurable maker-checker workflows where appropriate.

## Step 11.5 — Data Protection

Implement:

- HTTPS.
- Secure authentication.
- Least-privilege access.
- Secure session management.
- Server-side authorization.
- Input validation.
- Secure file uploads.
- Encryption of sensitive data where appropriate.
- Secure secrets management.
- Database access restrictions.
- Backup protection.
- Audit logging.

## Step 11.6 — Sensitive Information

Protect:

- Owner information.
- Vehicle identifiers.
- Criminal record references.
- Internal proceedings.
- Bidder information.
- Official approval documents.

Do not expose internal records through public endpoints.

### Acceptance Criteria

- Backend authorization is enforced.
- Unauthorized record access is blocked.
- Departmental data boundaries are maintained.
- Critical operations are audited.
- Sensitive documents are protected.

---

# 15. Phase 12 — Testing and Quality Assurance

**Priority:** Critical  
**Dependency:** All implemented modules

Testing must be conducted continuously, not postponed until the end of development.

## Step 12.1 — Unit Testing

Test individual services and utilities.

Examples:

- Vehicle identifier validation.
- Notice date calculations.
- Claim deadline calculations.
- Workflow transition validation.
- Auction eligibility evaluation.
- Carry-forward eligibility.

## Step 12.2 — Integration Testing

Test interactions between:

- Vehicle registration and verification.
- Verification and notice management.
- Notice management and unclaimed classification.
- Proclamation and ownership claims.
- Claims and vehicle return.
- RTO inspection and auction approval.
- Auction execution and carry-forward.
- Reporting and database queries.

## Step 12.3 — Workflow Testing

Test the complete lifecycle.

### Scenario A — Normal Auction Flow

1. Register a vehicle.
2. Complete TGPAU verification.
3. Record three notices.
4. Complete unclaimed eligibility.
5. Include vehicle in proclamation batch.
6. Record publication.
7. Complete the claim period.
8. Complete RTO inspection.
9. Classify as roadworthy.
10. Obtain CP approval.
11. Include vehicle in auction.
12. Record successful sale.
13. Complete payment and handover.
14. Close vehicle.

### Scenario B — Owner Claims Vehicle

1. Register a vehicle.
2. Complete verification.
3. Record notice history.
4. Record owner response or subsequent ownership claim.
5. Verify documents.
6. Forward claim to committee.
7. Record DCP decision.
8. Initiate return.
9. Record handover.
10. Close the vehicle.

### Scenario C — Scrap Vehicle

1. Complete unclaimed processing.
2. Complete applicable claim period.
3. Forward vehicle to RTO.
4. Record scrap classification.
5. Record certificate.
6. Process applicable disposal.
7. Close after authorized disposal.

### Scenario D — Unsold Vehicle

1. Complete normal auction eligibility.
2. Include vehicle in first auction.
3. Record unsold result.
4. Close the first auction event.
5. Create a second auction phase.
6. Carry forward the same vehicle.
7. Record its second auction result.

### Scenario E — Exceptional Claim

1. Complete proclamation.
2. Register an ownership claim.
3. Place the vehicle on hold where authorized.
4. Prevent normal auction progression while the hold is active.
5. Record the competent authority's decision.
6. Resume or close the workflow accordingly.

## Step 12.4 — Negative Testing

Test invalid actions:

- Skipping notice stages.
- Marking an unverified vehicle as eligible.
- Creating duplicate vehicles.
- Including scrap vehicles in roadworthy auction proposals.
- Auctioning vehicles without required approval.
- Editing approved certificates without authorization.
- Carrying forward a sold vehicle.
- Closing vehicles with incomplete handover.
- Accessing another station's records without permission.

## Step 12.5 — Regression Testing

Whenever existing functionality is modified, test the affected modules and their dependent workflows.

## Step 12.6 — User Acceptance Testing

Conduct testing using authorized departmental representatives and synthetic or appropriately anonymized records.

Validate:

- Actual operational sequence.
- Terminology.
- Approval hierarchy.
- Document formats.
- Report accuracy.
- Role permissions.
- Exceptional scenarios.

### Acceptance Criteria

- Critical workflows pass.
- Business rules are tested.
- Permissions are tested.
- Invalid transitions are blocked.
- Exports are validated.
- Existing functionality continues working.

---

# 16. Phase 13 — Production Readiness and Deployment

**Priority:** Critical  
**Dependency:** Functional completion and UAT

## Step 13.1 — Environment Separation

Maintain separate environments:

- Development.
- Testing / Staging.
- Production.

Do not use production data in development environments without explicit authorization and appropriate protection.

## Step 13.2 — Configuration Management

Use environment variables and secure configuration management.

Avoid:

- Hardcoded credentials.
- Secrets in source code.
- Production database credentials in development.
- Unrestricted debugging endpoints.

## Step 13.3 — Database Deployment

Implement:

- Versioned migrations.
- Database backups.
- Recovery procedures.
- Migration validation.
- Rollback or forward-recovery strategies.

## Step 13.4 — Logging and Monitoring

Monitor:

- API errors.
- Authentication failures.
- Database connectivity.
- Application health.
- Background job failures.
- Document generation failures.
- Scheduled deadline processing.

Do not log unnecessary sensitive personal or vehicle information.

## Step 13.5 — Backup and Recovery

Establish:

- Automated backups.
- Backup retention policies.
- Encrypted backup storage.
- Recovery testing.
- Disaster recovery documentation.

## Step 13.6 — Deployment Documentation

Prepare:

- Deployment guide.
- Environment setup.
- Database configuration.
- User setup.
- Backup procedures.
- Recovery procedures.
- Operational maintenance guide.

### Acceptance Criteria

- Production configuration is secured.
- Deployment is repeatable.
- Database recovery is tested.
- Monitoring is configured.
- Operational documentation is available.

---

# 17. Recommended Technical Architecture

The AI IDE must first identify the existing architecture before applying this recommendation.

The following is a logical architecture, not a mandate to replace the current technology stack.

## 17.1 Architecture Overview

```text
                  USERS
                    |
                    v
            AUTHENTICATION
                    |
                    v
              FRONTEND UI
                    |
                    v
              API LAYER
                    |
                    v
           AUTHORIZATION LAYER
                    |
                    v
             BUSINESS LOGIC
                    |
       +------------+------------+
       |            |            |
       v            v            v
   VEHICLE      WORKFLOW      REPORTING
   SERVICES      SERVICES      SERVICES
       |            |            |
       +------------+------------+
                    |
                    v
               DATA LAYER
                    |
          +---------+---------+
          |                   |
          v                   v
      DATABASE          DOCUMENT STORAGE
          |
          v
       AUDIT LOGS
```

## 17.2 Recommended Architectural Boundaries

Organize the application into logical modules.

Suggested modules:

```text
modules/
    authentication/
    users/
    departments/
    police-stations/
    vehicles/
    custody/
    verification/
    notices/
    unclaimed-register/
    proclamation/
    ownership-claims/
    rto-inspection/
    auction-approval/
    auctions/
    reports/
    documents/
    audit/
```

The exact folder structure must follow the existing framework and repository conventions.

Do not create a separate microservice for every module.

A modular monolith is a reasonable default for this application unless actual scalability, integration or organizational requirements justify distributed services.

## 17.3 Backend Service Separation

Separate:

- API controllers.
- Request validation.
- Application services.
- Domain/business rules.
- Data-access operations.
- Document generation.
- Background processing.
- Authorization.
- Audit logging.

Controllers should not contain complex workflow calculations.

Business rules must remain testable independently of the UI.

## 17.4 Database Transactions

Use transactions for operations that must succeed or fail together.

Examples:

- Creating a proclamation batch and associating vehicles.
- Creating an auction event and allocating approved lots.
- Carrying forward an unsold vehicle.
- Recording a claim decision and initiating the associated workflow transition.

Avoid partial database updates that leave the vehicle and its associated proceedings inconsistent.

---

# 18. Workflow Engine and State Transition Recommendations

The workflow engine is one of the most important technical components.

Do not implement the departmental lifecycle through arbitrary dropdown updates.

## 18.1 Controlled State Transitions

Every transition must define:

- Current state.
- Requested next state.
- Required conditions.
- Required permissions.
- Required documents.
- Responsible authority.
- Validation rules.
- Audit event.

Example:

```text
CURRENT STATE:
NOTICE_PROCESS

REQUESTED STATE:
UNCLAIMED_ELIGIBLE

VALIDATION:
- TGPAU verification cleared.
- Three required notices recorded.
- Required notice service conditions satisfied.
- Applicable response period completed.
- No unresolved owner claim.
- No active legal hold.

AUTHORIZATION:
Concerned authorized officer.

RESULT:
Transition permitted or rejected.
```

## 18.2 Workflow Rules

Implement rules centrally.

For example:

```text
canProceedToAuction(vehicle):

    require vehicle.unclaimedEligibility
    require vehicle.proclamationCompleted
    require vehicle.claimPeriodCompleted
    require vehicle.noUnresolvedClaims
    require vehicle.noActiveHold
    require vehicle.rtoClassification == ROADWORTHY
    require vehicle.rtoCertificateValid
    require vehicle.auctionProposalApproved

    return true
```

This is illustrative pseudocode, not a complete implementation.

Actual conditions must be aligned with the approved departmental procedure.

## 18.3 Workflow History

Maintain an independent transition history.

Example:

| Previous State | New State | User | Date | Reason |
|---|---|---|---|---|
| Registered | Verification Pending | Officer A | Date | Initial registration |
| Verification Pending | Verification Cleared | Officer B | Date | Verification recorded |
| Notice Process | Unclaimed Eligible | Officer A | Date | Required process completed |

The history must not be overwritten by later status changes.

## 18.4 Configurable Rules

The following should be configurable through authorized administrative settings where permitted:

- Notice intervals.
- Response periods.
- Claim-period duration.
- Required document categories.
- Approval hierarchy.
- Auction phase rules.
- Deadline notification schedules.

Changing a configuration must not silently rewrite existing completed proceedings.

Record the configuration version used for relevant deadline calculations and approvals.

---

# 19. Recommended UI and Navigation Structure

The application should provide a consistent navigation model aligned with the departmental process.

Suggested primary navigation:

```text
DASHBOARD

VEHICLE MANAGEMENT
    - Vehicle Register
    - Register New Vehicle
    - Department Management
    - Police Stations
    - Custody Transfers

VERIFICATION & NOTICES
    - TGPAU Verification
    - Notice Management
    - Pending Notices

UNCLAIMED PROCESSING
    - Unclaimed Register
    - Eligibility Review

PROCLAMATION
    - Proclamation Batches
    - CP Submissions
    - Publication Records

OWNERSHIP CLAIMS
    - Claim Register
    - Document Verification
    - Committee Review
    - DCP Approval
    - Vehicle Returns

RTO MANAGEMENT
    - RTO Forwarding
    - Inspection Register
    - Roadworthy Vehicles
    - Scrap Vehicles

AUCTION MANAGEMENT
    - Auction Proposals
    - CP Approval
    - Auction Events
    - Auction Catalogue
    - Auction Results
    - Unsold Vehicles
    - Auction Phases

REPORTS & EXPORTS
    - Report Catalogue
    - Dynamic Export
    - Generated Documents

ADMINISTRATION
    - Users & Roles
    - Permissions
    - Workflow Configuration
    - Document Templates
    - Audit Logs
```

The actual navigation must be adapted to the existing application.

## 19.1 Vehicle Detail Page

The vehicle detail page should act as the central reference point.

It should include:

- Vehicle summary.
- Current status.
- Responsible department.
- Police station.
- Current custody.
- Pending actions.
- Full lifecycle timeline.
- Related documents.
- Associated proceedings.
- Auction history.

## 19.2 Bulk Operations

Support bulk selection for operations where the departmental process permits it.

Examples:

- Consolidated vehicle lists.
- Proclamation batches.
- RTO forwarding.
- Auction proposals.
- Reports.

Do not allow bulk actions to bypass individual vehicle eligibility validation.

## 19.3 UI Design Principles

Follow:

- Consistent typography.
- Clear information hierarchy.
- Accessible colour contrast.
- Reusable form components.
- Consistent tables and filters.
- Clear status indicators.
- Appropriate confirmation dialogs.
- Responsive layouts.
- Meaningful empty states.
- Clear error messages.

Avoid unnecessary visual complexity.

---

# 20. Document and File Management Strategy

Documents are integral to this application.

The system should not treat file uploads as unrelated attachments.

Each document must be associated with a specific business entity or departmental proceeding.

## 20.1 Document Categories

Recommended categories:

- Vehicle photographs.
- Seizure records.
- TGPAU verification evidence.
- First notice.
- Second notice.
- Third notice.
- Notice acknowledgements.
- Proclamation orders.
- Press notes.
- Ownership documents.
- Committee proceedings.
- DCP approvals.
- Return authorizations.
- RTO certificates.
- CP auction approvals.
- Auction notices.
- Auction proceedings.
- Payment receipts.
- Handover acknowledgements.
- Scrap disposal records.

## 20.2 Document Versioning

Maintain:

- Document version.
- Upload date.
- Uploaded by.
- Approval status.
- Replaced document reference.
- Reason for replacement.

Do not silently replace approved official documents.

## 20.3 Secure Storage

Use private document storage.

Do not expose direct public storage URLs for sensitive records.

Implement controlled download endpoints with authorization checks.

## 20.4 Document Generation

Use reusable templates and server-side generation.

The document-generation service should retrieve actual database records.

Do not duplicate business data through manually maintained export templates.

---

# 21. Background Jobs and Notifications

Some departmental activities involve deadlines and periodic monitoring.

These should be handled through reliable background processing where supported by the existing architecture.

Recommended background operations:

- Upcoming notice reminders.
- Pending service confirmation reminders.
- Response-period monitoring.
- Claim-period expiry monitoring.
- Pending approval reminders.
- Inspection-pending reminders.
- Auction scheduling reminders.
- Unsold vehicle carry-forward reminders.

## 21.1 Notification Channels

Depending on departmental authorization and available infrastructure:

- In-application notifications.
- Email.
- SMS.
- Other approved communication channels.

Do not assume SMS or external messaging integration is available.

## 21.2 Background Job Reliability

Implement:

- Retry handling.
- Failure logging.
- Idempotency.
- Job execution history.
- Duplicate notification prevention.
- Appropriate timezone handling.

The application's timezone should be configured for the relevant departmental operating location.

A notification must not itself change the legal or departmental status of a vehicle.

---

# 22. Research-Informed Procedural Design Considerations

The engineering design should account for the distinction between abandoned vehicles, seized property, case property and property that has been declared eligible for disposal.

The following public references provide useful context.

These references inform system design but do not replace the department's approved SOP or legal interpretation.

## 22.1 Bharatiya Nagarik Suraksha Sanhita, 2023

Relevant provisions include:

- Section 497 — Order for custody and disposal of property pending trial in certain cases.
- Section 498 — Disposal of property at conclusion of trial.
- Section 503 — Procedure by police upon seizure of property.
- Section 504 — Procedure where no claimant appears within six months.

The precise applicability of these sections depends on the nature of the seizure, the legal status of the property and the competent authority.

The application should support the required procedural records without assuming that every vehicle follows an identical statutory route.

Reference:

https://www.cytrain.ncrb.gov.in/staticpage/web_pages/ChaptersBNSS.html

## 22.2 Hyderabad City Police Proclamation Practice

The Hyderabad City Police official February 2024 proclamation/press note provides a relevant example of the public notice mechanism.

It references Section 7 of the Hyderabad (Metropolitan Area) Police Act, 2004 read with Section 40 of the Hyderabad City Police Act.

The notice provides a six-month opportunity for persons having ownership or hypothecation interests to submit claims.

Reference:

https://hyderabadpolice.gov.in/assets/news/2024/02Feb/15022024.pdf

## 22.3 Police Malkhana Management

The BPR&D Malkhana Management System provides useful procedural context for managing property maintained in police custody.

It highlights the need to distinguish vehicles associated with criminal cases from other seized or unclaimed vehicles and to follow applicable release and disposal procedures.

Reference:

https://bprd.mha.gov.in/uploads/pdf/Final%20Malkhana%20Management%20System.pdf

## 22.4 Motor Vehicles Act, 1988

Section 127 is relevant to abandoned vehicles in public places.

The application should distinguish an abandoned vehicle identified in a public place from a vehicle seized and retained under a different legal proceeding.

Reference:

https://www.indiacode.nic.in/

## 22.5 Central Motor Vehicles Rules

Rule 57 of the Central Motor Vehicles Rules, 1989 is relevant to transfer of ownership of vehicles purchased through public auction.

The application should maintain the documents and references required for the applicable post-auction ownership-transfer process.

Reference:

https://www.transport.telangana.gov.in/html/registration-ownershiptransfer-auction.html

## 22.6 Research-Based Design Recommendations

Based on the above procedural context, the following design decisions are recommended:

1. Maintain a legal/proceeding classification for each vehicle.
2. Do not automatically combine all seized and abandoned vehicles into one disposal workflow.
3. Maintain the legal basis and relevant order references for each applicable proceeding.
4. Preserve the source and date of each notice, order and publication.
5. Maintain separate ownership claims and disposal records.
6. Preserve inspection and certification records.
7. Maintain bidder payment and ownership handover records.
8. Make legal and departmental rules configurable only where authorized.
9. Maintain an auditable record of exceptions and deviations.

---

# 23. Cross-Cutting Engineering Standards

The following requirements apply to every development phase.

## 23.1 Code Quality

- Follow existing project conventions.
- Use clear naming.
- Avoid duplicated business logic.
- Keep functions focused.
- Separate UI from business logic.
- Avoid unnecessary global state.
- Reuse validated utilities.
- Remove obsolete code only after confirming it is unused.
- Maintain meaningful error handling.

## 23.2 API Standards

Follow consistent conventions for:

- HTTP methods.
- Resource naming.
- Request validation.
- Response structures.
- Pagination.
- Sorting.
- Filtering.
- Error codes.
- Authorization.

Use appropriate HTTP status codes.

Do not expose internal exception messages or database details to clients.

## 23.3 Data Consistency

- Use transactions where required.
- Validate relationships.
- Prevent duplicate records.
- Preserve historical records.
- Avoid unsafe concurrent updates.
- Handle concurrent approvals carefully.

## 23.4 Performance

- Add indexes for frequent search fields.
- Implement server-side pagination.
- Avoid unnecessary database queries.
- Use optimized reporting queries.
- Avoid loading entire vehicle registers into the browser.
- Generate large exports asynchronously where necessary.

## 23.5 Accessibility and Usability

- Use semantic controls.
- Maintain keyboard accessibility.
- Provide visible validation messages.
- Avoid relying on colour alone for statuses.
- Support practical desktop workflows.
- Ensure critical actions are clearly distinguishable.

---

# 24. Recommended Development Documentation Structure

Maintain technical documentation separately from the functional case study.

Suggested repository structure:

```text
project-root/
│
├── CASE_STUDY.md
├── RECOMMENDED_APPROACH.md
├── README.md
│
├── docs/
│   │
│   ├── architecture/
│   │   ├── SYSTEM_ARCHITECTURE.md
│   │   ├── DATABASE_DESIGN.md
│   │   ├── ER_DIAGRAM.md
│   │   ├── WORKFLOW_STATES.md
│   │   ├── API_ARCHITECTURE.md
│   │   └── DATA_DICTIONARY.md
│   │
│   ├── requirements/
│   │   ├── FUNCTIONAL_REQUIREMENTS.md
│   │   ├── NON_FUNCTIONAL_REQUIREMENTS.md
│   │   ├── BUSINESS_RULES.md
│   │   └── REQUIREMENTS_GAP_MATRIX.md
│   │
│   ├── workflows/
│   │   ├── VEHICLE_REGISTRATION.md
│   │   ├── VERIFICATION_AND_NOTICES.md
│   │   ├── PROCLAMATION.md
│   │   ├── OWNERSHIP_CLAIMS.md
│   │   ├── RTO_INSPECTION.md
│   │   └── AUCTION_MANAGEMENT.md
│   │
│   ├── security/
│   │   ├── RBAC_MATRIX.md
│   │   ├── DATA_PROTECTION.md
│   │   └── AUDIT_POLICY.md
│   │
│   ├── testing/
│   │   ├── TEST_STRATEGY.md
│   │   ├── TEST_CASES.md
│   │   └── UAT_CHECKLIST.md
│   │
│   ├── deployment/
│   │   ├── DEPLOYMENT_GUIDE.md
│   │   ├── ENVIRONMENT_CONFIGURATION.md
│   │   └── BACKUP_AND_RECOVERY.md
│   │
│   └── analysis/
│       ├── PROTOTYPE_ASSESSMENT.md
│       ├── TECHNICAL_DEBT.md
│       └── IMPLEMENTATION_ROADMAP.md
│
└── src/
    └── Existing application structure
```

This is a recommended documentation structure, not a requirement to create every file immediately.

Create documents when the corresponding implementation or design work requires them.

---

# 25. Implementation Tracking and Phase Management

The AI IDE must maintain a development progress record.

Recommended file:

`docs/IMPLEMENTATION_PROGRESS.md`

Use the following format:

| Phase | Description | Status | Dependencies | Verification |
|---|---|---|---|---|
| 00 | Prototype assessment | Pending | Existing repository | Assessment reviewed |
| 01 | Domain and database architecture | Pending | 00 | ER diagram approved |
| 02 | Vehicle registry | Pending | 01 | Registration tests |
| 03 | Verification and notices | Pending | 02 | Workflow tests |
| 04 | Unclaimed and proclamation | Pending | 03 | Batch tests |
| 05 | Ownership claims | Pending | 04 | Claim tests |
| 06 | RTO inspection | Pending | 05 | Classification tests |
| 07 | Auction approval | Pending | 06 | Approval tests |
| 08 | Auction execution | Pending | 07 | Auction tests |
| 09 | Reports and exports | Pending | Core modules | Export tests |
| 10 | Dashboard | Pending | Core modules | Dashboard validation |
| 11 | Security | Pending | Authentication and modules | Security tests |
| 12 | QA | Pending | Implemented modules | Test report |
| 13 | Deployment | Pending | QA and UAT | Deployment validation |

Allowed statuses:

- Not Started.
- In Progress.
- Blocked.
- Under Review.
- Completed.

A phase must not be marked completed merely because the UI has been created.

Completion requires working functionality, backend validation, relevant tests and documentation.

---

# 26. AI IDE Execution Protocol

The AI IDE must follow these instructions throughout the project.

## 26.1 Before Every Phase

1. Read `CASE_STUDY.md`.
2. Read `RECOMMENDED_APPROACH.md`.
3. Read the relevant technical documents.
4. Inspect the affected existing modules.
5. Identify dependencies.
6. Prepare an implementation plan.
7. Identify potential regressions.
8. Explain any major architectural changes before making them.

## 26.2 During Implementation

1. Follow the existing repository architecture.
2. Reuse existing components where possible.
3. Implement backend rules before relying on frontend validation.
4. Use database migrations.
5. Add appropriate tests.
6. Preserve existing data.
7. Maintain audit history.
8. Update documentation.
9. Avoid unrelated refactoring.

## 26.3 After Every Phase

Provide a completion report containing:

- What was implemented.
- Which existing modules were modified.
- Which new modules were introduced.
- Database changes.
- API changes.
- UI changes.
- Business rules implemented.
- Tests executed.
- Test results.
- Known limitations.
- Remaining tasks.
- Any departmental clarifications required.

## 26.4 Handling Missing Requirements

When a required business rule is not documented:

- Do not invent an official procedure.
- Identify the missing information.
- Document the assumption.
- Mark the functionality as requiring confirmation.
- Implement a configurable or controlled mechanism where practical.

## 26.5 Handling Existing Implementation Conflicts

If the existing prototype contradicts the documented workflow:

1. Identify the conflict.
2. Explain the existing behaviour.
3. Explain the required behaviour.
4. Identify affected records and modules.
5. Propose the safest migration.
6. Avoid destructive changes.
7. Request approval where the change affects established functionality or data.

## 26.6 Scope Control

Implement only the approved phase.

Do not start unrelated future phases merely because they are technically convenient.

Do not replace the existing frontend, backend, database or authentication system without a documented justification and approval.

---

# 27. Final Production Acceptance Checklist

The application should not be considered production-ready until the following criteria are satisfied.

## Functional completeness

- [ ] Vehicle registration works.
- [ ] Source department and custody are maintained separately.
- [ ] TGPAU verification records are supported.
- [ ] Three-notice workflow works.
- [ ] Unclaimed eligibility is validated.
- [ ] Proclamation batches are supported.
- [ ] Public claim periods are monitored.
- [ ] Ownership claims are independently managed.
- [ ] Committee and DCP approvals are traceable.
- [ ] Vehicle return is documented.
- [ ] RTO inspection and certification work.
- [ ] Scrap and roadworthy vehicles are separated.
- [ ] CP auction approval works.
- [ ] Multiple auction phases are supported.
- [ ] Payment and handover are recorded.
- [ ] Unsold vehicles can be carried forward.
- [ ] Final disposition is traceable.

## Data integrity

- [ ] Permanent Vehicle IDs.
- [ ] Database constraints.
- [ ] No duplicate vehicle creation during workflow transitions.
- [ ] Historical proceedings retained.
- [ ] Document references preserved.
- [ ] Audit history available.
- [ ] Database migrations tested.

## Security

- [ ] Role-based access.
- [ ] Backend authorization.
- [ ] Departmental data isolation.
- [ ] Secure authentication.
- [ ] Secure document storage.
- [ ] Input validation.
- [ ] Sensitive-data protection.
- [ ] Audit logging.

## Reporting

- [ ] Dynamic filtering.
- [ ] Department-wise reports.
- [ ] Police station-wise reports.
- [ ] Proclamation exports.
- [ ] Claim reports.
- [ ] RTO reports.
- [ ] Auction reports.
- [ ] Carry-forward reports.
- [ ] PDF generation.
- [ ] XLSX generation.
- [ ] CSV generation.
- [ ] Export audit history.

## Quality and deployment

- [ ] Unit tests.
- [ ] Integration tests.
- [ ] Workflow tests.
- [ ] Negative tests.
- [ ] Regression tests.
- [ ] User acceptance testing.
- [ ] Environment separation.
- [ ] Secure configuration.
- [ ] Backup and recovery.
- [ ] Monitoring and logging.
- [ ] Deployment documentation.

---

# 28. Final Engineering Direction

The Unclaimed Vehicle Auction Management System should be developed as a centralized departmental workflow application with a permanent vehicle registry, controlled business processes, independent departmental proceedings, secure document management and consolidated reporting.

The most important architectural decisions are:

1. **Vehicle-centric data architecture:** One permanent vehicle identity throughout the lifecycle.
2. **Independent workflow entities:** Notices, claims, proclamations, inspections and auction events must have their own records.
3. **Controlled state transitions:** Vehicle progression must be determined by validated business rules rather than unrestricted status updates.
4. **Batch-based departmental proceedings:** Multiple vehicles must be consolidated without losing individual traceability.
5. **Configurable procedural rules:** Departmental timelines and approval requirements must be maintainable without unsafe code modifications.
6. **Role-based departmental access:** Users must only perform operations authorized for their responsibilities.
7. **Complete document traceability:** Every official record must be associated with its corresponding vehicle or proceeding.
8. **Historical auction management:** Unsold vehicles must progress into subsequent auction phases without duplication.
9. **Centralized reporting:** Departmental reports and official documents must be generated from actual application records.
10. **Incremental enhancement:** Existing working functionality must be preserved and improved through controlled development.

**The final objective is not merely to digitize vehicle records. It is to establish an auditable, secure and operationally accurate digital representation of the complete unclaimed vehicle processing and auction lifecycle followed by Hyderabad City Police.**

The AI IDE must treat `CASE_STUDY.md` as the functional context and this document as the recommended engineering and implementation strategy.

**Initial execution instruction:** Start with Phase 00 only. Analyze the existing prototype, prepare the assessment and requirements gap matrix, and wait for approval before implementing major changes.

---

**Document Status:** Recommended Engineering Baseline  
**Version:** 1.0  
**Related Document:** `CASE_STUDY.md`  
**Implementation Policy:** Incremental, modular and approval-driven development.