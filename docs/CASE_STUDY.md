# CASE STUDY
# Unclaimed Vehicle Auction Management System
### Hyderabad City Police — Telangana

**Document Type:** Functional Case Study & Departmental Process Specification  
**Project:** Unclaimed Vehicle Auction Management System  
**Department:** Hyderabad City Police, Telangana  
**Document Purpose:** Establish the operational background, existing departmental procedures, stakeholders, vehicle lifecycle, business requirements, exceptions and expected system behaviour.

---

# 1. Executive Summary

The Unclaimed Vehicle Auction Management System is intended to digitize and manage the complete departmental process of identifying, registering, verifying, processing, proclaiming, inspecting and disposing of abandoned and unclaimed vehicles under the jurisdiction of Hyderabad City Police.

Currently, vehicles collected through different police departments and police stations remain in their respective custody locations until the required verification, notice issuance, ownership-claim and disposal procedures are completed.

The process involves multiple authorities, including:

- Traffic Police Department.
- Law & Order Police Department.
- Concerned Police Stations.
- Commissioner of Police (CP).
- Deputy Commissioner of Police (DCP).
- Unclaimed Vehicles Committee.
- Regional Transport Office (RTO) / Transport Department.
- Auction Administration.

The process is not limited to identifying an abandoned vehicle and putting it up for auction. It involves multiple administrative and legal proceedings, verification requirements, public notifications, ownership claims, departmental approvals and vehicle-condition assessments.

The proposed application will serve as a centralized system for maintaining vehicle records, monitoring procedural progress, managing departmental responsibilities, generating consolidated proceedings and maintaining a traceable history of every vehicle.

The primary objective is to establish a unified digital workflow that reflects the actual departmental process while reducing manual record maintenance, repetitive data entry, procedural delays and difficulties in generating consolidated reports.

# 2. Background and Existing Operational Scenario

## 2.1 Sources of Vehicles

Vehicles enter the unclaimed vehicle processing system through different channels.

The major contributing departments are:

### A. Traffic Police Department

Traffic Police is the primary source of vehicles entering this process.

Vehicles may be collected or seized in connection with:

- Drink-and-drive cases.
- Traffic enforcement operations.
- Vehicles involved in traffic-related incidents.
- Vehicles abandoned on public roads.
- Other applicable traffic enforcement proceedings.

Vehicles collected through Traffic Police are initially maintained under the custody of the concerned traffic authorities or designated police station.

### B. Law & Order Police Department

A comparatively smaller number of vehicles originate from Law & Order Police.

These vehicles are collected through individual police stations and may include:

- Abandoned vehicles identified within police station jurisdictions.
- Vehicles seized during law-and-order operations.
- Vehicles deposited at police stations.
- Other vehicles brought under police custody through applicable proceedings.

The concerned police station maintains the initial vehicle details and custody records.

### C. Abandoned Vehicle Identification

Certain vehicles may be identified as abandoned without an immediately identifiable owner or claimant.

These vehicles are collected and brought under the custody of the concerned police station or authorized police unit.

Their details must be registered and verified before proceeding through the unclaimed vehicle process.

## 2.2 Existing Custody Arrangement

Vehicles are initially stored at the respective police stations or designated locations where they were seized, deposited or collected.

The physical custody of a vehicle does not necessarily transfer to a centralized auction facility immediately after registration.

The concerned police station remains an important reference point throughout the initial processing and ownership-claim stages.

The system must therefore distinguish between:

1. The department from which the vehicle originated.
2. The police station responsible for the vehicle.
3. The actual physical storage location.
4. The authority currently responsible for processing the vehicle.

These attributes must remain traceable even when a vehicle is subsequently transferred to another location.

## 2.3 Existing Information Verification System — TGPAU

The police personnel use an application referred to as:

**TGPAU — Telangana Police Abandoned Vehicles.**

The application is used to verify vehicle details against available police records.

The verification is performed using identifying information such as:

- Registration number.
- Chassis number.
- Engine number.
- TR number.

The objective is to identify whether the vehicle has any association with other police records, PT cases or criminal proceedings.

This verification is important because a vehicle appearing to be abandoned may still be connected with an ongoing investigation or another legal proceeding.

The verification findings are considered before proceeding with the unclaimed vehicle classification.

The proposed system must maintain a corresponding verification record, including the verification outcome, reference details, date and responsible personnel.

**Important distinction:** TGPAU is an existing departmental application in the described workflow. The proposed application should not assume direct integration unless an authorized API or integration mechanism is made available.

---

# 3. Overall Departmental Process

The complete operational process can be divided into the following major phases.

| Phase | Name | Primary responsibility |
|---|---|---|
| 01 | Vehicle Collection and Registration | Traffic / Law & Order / Police Stations |
| 02 | Vehicle Verification | Concerned Police Station |
| 03 | Three-Notice Procedure | Concerned Police Station |
| 04 | Unclaimed Vehicle Classification | Concerned Police Station / Authorized Officers |
| 05 | Consolidation and Proclamation | Unclaimed Vehicles Administration / CP Office |
| 06 | Public Claim Period | CP Office / Concerned Police Stations |
| 07 | Ownership Claim Processing | Police Station / Committee / DCP |
| 08 | RTO Inspection and Classification | Transport Department |
| 09 | Final Auction Approval | CP Office |
| 10 | Auction Execution and Disposal | Auction Administration |
| 11 | Subsequent Auction Phases | Auction Administration |

These phases collectively represent the vehicle lifecycle.

A vehicle may exit the normal auction workflow at different points if an ownership claim is accepted, the vehicle is classified as scrap, or another authorized disposal decision is taken.

---

# 4. Detailed Departmental Workflow

# PHASE 01 — Vehicle Collection and Initial Registration

**Objective:** Record all vehicles entering police custody and establish their initial identity, source and storage information.

### Procedure

**Step 1.1 — Vehicle Identification**

A vehicle is identified through Traffic Police, Law & Order Police or an abandoned vehicle collection process.

**Step 1.2 — Vehicle Collection**

The vehicle is seized, collected or deposited under the responsibility of the concerned police authority.

**Step 1.3 — Police Station Assignment**

The vehicle is associated with the concerned police station or designated custody location.

**Step 1.4 — Initial Record Preparation**

The concerned personnel collect the available identifying information and supporting seizure or collection details.

**Step 1.5 — Vehicle Registration**

The vehicle is entered into the proposed centralized application.

The following information must be recorded:

| Information | Description |
|---|---|
| Vehicle ID | Unique system-generated identifier |
| Registration Number | Vehicle registration number |
| Chassis Number | Vehicle chassis identifier |
| Engine Number | Engine identifier |
| TR Number | Temporary registration number, where applicable |
| Vehicle Category | Two-wheeler, four-wheeler, commercial, etc. |
| Manufacturer | Vehicle manufacturer |
| Model | Vehicle model |
| Colour | Vehicle colour |
| Collection Date | Date of seizure or collection |
| Source Department | Traffic / Law & Order / Abandoned |
| Police Station | Concerned police station |
| Case Reference | Related case or enforcement reference |
| Seizure Reason | Reason for collection |
| Storage Location | Current physical custody location |
| Supporting Documents | Seizure memo, photographs and related documents |

**Step 1.6 — Initial Status Assignment**

The vehicle is assigned an initial registration status.

It must remain distinguishable from vehicles that have already completed verification and notice procedures.

### Expected Outcome

A uniquely identifiable vehicle record is established.

The vehicle is associated with its source department, police station, collection details and physical custody location.

### Important Operational Constraint

A vehicle must not be treated as an unclaimed vehicle merely because it has been registered as abandoned or seized.

Registration and unclaimed classification are separate procedural events.

---

# PHASE 02 — Criminal Record Verification Through TGPAU

**Objective:** Determine whether the registered vehicle is associated with any other police records or criminal proceedings.

### Procedure

**Step 2.1 — Verification Initiation**

After initial registration, the concerned police station initiates vehicle verification through TGPAU.

**Step 2.2 — Identifier Submission**

Available vehicle identifiers are entered into TGPAU:

- Registration Number.
- Chassis Number.
- Engine Number.
- TR Number.

**Step 2.3 — Record Examination**

The application is checked for available associations with:

- PT cases.
- Crime records.
- Other relevant police records.
- Related vehicle identification records.

**Step 2.4 — Verification Result**

The personnel record the outcome of the verification.

Possible outcomes include:

1. No relevant record identified.
2. Related record identified.
3. Verification inconclusive.
4. Additional verification required.

**Step 2.5 — Supporting Evidence**

Where necessary, reference details or supporting verification documents are maintained.

**Step 2.6 — Clearance**

The concerned authority evaluates the verification result and records whether the vehicle can proceed to the next stage.

### Expected Outcome

The vehicle receives a recorded verification result.

Vehicles requiring further investigation or clearance remain outside the normal unclaimed processing path until the matter is resolved by the authorized authority.

### Important Operational Constraint

The proposed system records the verification process and its outcome. It must not independently conclude that a vehicle is legally clear merely because a search returned no matching record.

---

# PHASE 03 — Three-Notice Procedure

**Objective:** Provide the registered owner with repeated opportunities to identify and claim the vehicle before it is considered for unclaimed classification.

This is a mandatory procedural stage in the departmental workflow described for this project.

### Procedure

**Step 3.1 — Owner Identification**

The concerned police station identifies the registered owner using available vehicle and registration information.

**Step 3.2 — First Notice**

The first notice is prepared and served to the registered owner.

The notice issuance and service details are recorded.

**Step 3.3 — Second Notice**

The second notice is issued after an interval of one week from the first notice.

**Step 3.4 — Third Notice**

The third notice is issued after an interval of one week from the second notice.

**Step 3.5 — Notice Response Monitoring**

The concerned police station monitors whether the registered owner responds to any of the three notices.

**Step 3.6 — Final Evaluation**

After the prescribed notice process and applicable response period, the concerned authority evaluates the case.

If no response has been received and all required procedural conditions are satisfied, the vehicle may be recommended for unclaimed classification.

### Notice Information to Maintain

| Field | Description |
|---|---|
| Notice Number | Unique notice reference |
| Notice Sequence | First / Second / Third |
| Vehicle ID | Associated vehicle |
| Owner Details | Registered owner details |
| Notice Issue Date | Date of notice preparation/issuance |
| Notice Service Date | Date notice was served |
| Service Method | Applicable delivery method |
| Acknowledgement | Service proof |
| Response Status | Received / Not Received |
| Response Date | Date of response, if any |
| Supporting Document | Notice copy or acknowledgement |

### Notice Workflow

```text
FIRST NOTICE
     |
     v
WAIT FOR PRESCRIBED INTERVAL
     |
     v
SECOND NOTICE
     |
     v
WAIT FOR PRESCRIBED INTERVAL
     |
     v
THIRD NOTICE
     |
     v
EVALUATE SERVICE AND RESPONSE
     |
     +----------------------+
     |                      |
 RESPONSE RECEIVED      NO RESPONSE
     |                      |
     v                      v
CLAIM WORKFLOW        VERIFY PROCEDURAL
                      REQUIREMENTS
                             |
                             v
                    UNCLAIMED ELIGIBILITY
```

### Important Exceptions

- A response to any notice must be recorded.
- An unsuccessful delivery must not be treated as successful service.
- An incomplete notice process must not automatically qualify the vehicle for unclaimed classification.
- Any deviation from the prescribed schedule must have an authorized explanation and supporting record.

### Expected Outcome

Vehicles satisfying the required notice and response conditions become eligible for consideration in the unclaimed vehicle register.

---

# PHASE 04 — Unclaimed Vehicle Classification

**Objective:** Identify vehicles that have completed the required preliminary procedures and are eligible for consolidated departmental processing.

### Procedure

**Step 4.1 — Eligibility Review**

The concerned police station verifies:

- Vehicle registration information.
- TGPAU verification status.
- Three-notice completion.
- Notice service records.
- Absence of an unresolved ownership response.
- Other applicable departmental clearances.

**Step 4.2 — Unclaimed Recommendation**

The concerned authority recommends the vehicle for unclaimed classification.

**Step 4.3 — Register Entry**

The vehicle is included in the unclaimed vehicle register.

**Step 4.4 — Consolidation Preparation**

Eligible vehicles from different police stations and departments are accumulated for consolidated processing.

### Expected Outcome

A consolidated set of vehicles eligible for the next departmental proceedings is available.

### Important Distinction

An unclaimed classification in the internal vehicle register does not itself constitute final disposal authorization or automatic transfer of ownership.

---

# PHASE 05 — Consolidation and Proclamation

**Objective:** Consolidate eligible unclaimed vehicles and initiate the prescribed public proclamation process through the competent authority.

### Procedure

**Step 5.1 — Vehicle Consolidation**

Vehicles declared eligible for unclaimed processing are consolidated into a common list.

Vehicles may originate from:

- Multiple Traffic Police units.
- Multiple Law & Order police stations.
- Different collection periods.

**Step 5.2 — Consolidated Note Preparation**

A consolidated note containing the relevant vehicle details is prepared.

**Step 5.3 — Submission to Commissioner of Police**

The consolidated details are forwarded to the Commissioner of Police for consideration and appropriate action.

**Step 5.4 — Proclamation Order**

Following the required departmental approval, the proclamation order is prepared and issued through the authorized process.

**Step 5.5 — Press Note Preparation**

A public press note is prepared containing the relevant information about the vehicles and the ownership-claim procedure.

**Step 5.6 — Public Publication**

The proclamation or public notice is communicated through the prescribed channels.

These may include:

- Official Hyderabad City Police website.
- Social media channels.
- Press/publication channels.
- Other authorized communication mechanisms.

**Step 5.7 — Publication Record**

The order reference, press note, publication date and relevant supporting documents are maintained.

### Information Required in the Consolidated Vehicle List

- Vehicle registration number.
- Chassis number.
- Engine number.
- Vehicle category.
- Make and model.
- Concerned police station.
- Source department.
- Available identifying details.
- Other information required by the competent authority.

### Proclamation Batch Information

Each consolidated proceeding should have a unique reference.

It must retain the association between the proceeding and all included vehicles.

A vehicle must remain independently traceable even when it is included in a consolidated batch.

### Expected Outcome

The eligible vehicle list is formally processed for public proclamation.

The public claim period is initiated based on the applicable proclamation and publication procedure.

---

# PHASE 06 — Six-Month Public Ownership Claim Period

**Objective:** Provide a defined opportunity for owners or other persons having a legally recognized interest in the vehicle to submit their claims before the vehicle proceeds towards auction.

### Procedure

**Step 6.1 — Claim Period Commencement**

The claim period is calculated using the applicable proclamation date or legally prescribed commencement event.

For the Hyderabad City Police process described in this case study, the public notice specifies six months from the date of proclamation.

**Step 6.2 — Public Availability**

The relevant vehicle list and proclamation details are made available through authorized public communication channels.

**Step 6.3 — Claim Submission**

An owner or person having a relevant ownership or hypothecation interest may approach the designated authority and submit a claim.

**Step 6.4 — Concerned Police Station Identification**

The claim is associated with the concerned police station responsible for the vehicle.

**Step 6.5 — Claim Registration**

The claim and supporting documents are registered for verification.

**Step 6.6 — Claim Monitoring**

The claim is tracked independently for further departmental processing.

### Important Operational Requirement

The six-month claim period must be maintained separately for each proclamation batch or vehicle, according to the applicable legal and departmental commencement rules.

The system must not assume that every vehicle in the entire register shares the same claim-period deadline.

### Expected Outcome

At the end of the applicable claim period, vehicles without unresolved claims can be evaluated for subsequent processing.

Vehicles with claims must be handled through the ownership-claim procedure.

---

# PHASE 07 — Ownership Claim Verification and Vehicle Return

**Objective:** Process claims received from owners and facilitate the return of eligible vehicles after the required verification and approvals.

### Procedure

**Step 7.1 — Claimant Approaches Concerned Police Station**

The claimant approaches the police station responsible for the vehicle.

**Step 7.2 — Document Submission**

The claimant submits documents supporting their ownership or legally recognized interest in the vehicle.

Possible documents include:

- Registration Certificate.
- Identity and address proof, where required.
- Purchase or ownership documents.
- Insurance or hypothecation-related documents, where relevant.
- Other documents prescribed by the department.

The exact document checklist must be approved by the department.

**Step 7.3 — Police Station Verification**

The concerned police station examines the submitted documents and records its verification findings.

**Step 7.4 — Forwarding to Unclaimed Vehicles Committee**

The police station forwards the relevant claim documents and findings to the Unclaimed Vehicles Committee.

**Step 7.5 — Committee Examination**

The committee examines the claim and the supporting records.

**Step 7.6 — DCP Approval**

The matter is processed for the required DCP approval.

**Step 7.7 — Decision Recording**

The approval or rejection decision is recorded with the appropriate reference and remarks.

**Step 7.8 — Vehicle Return Authorization**

When approved, the required communication or authorization is issued to facilitate returning the vehicle to the concerned police station.

**Step 7.9 — Police Station Handover**

The concerned police station receives the vehicle back into its custody, where applicable.

**Step 7.10 — Owner Handover**

The vehicle is handed over to the verified claimant after completing the applicable handover formalities.

The final handover details are recorded.

### Claim Workflow

```text
OWNER SUBMITS CLAIM
         |
         v
CONCERNED POLICE STATION
         |
         v
DOCUMENT VERIFICATION
         |
         v
FORWARD TO COMMITTEE
         |
         v
COMMITTEE EXAMINATION
         |
         v
DCP APPROVAL
         |
         +----------------------+
         |                      |
      APPROVED               REJECTED
         |                      |
         v                      v
RETURN AUTHORIZATION     RECORD DECISION
         |
         v
VEHICLE RETURN TO PS
         |
         v
OWNER HANDOVER
         |
         v
CLOSE VEHICLE PROCESS
```

### Claim-Related Exceptional Scenarios

The system must support:

1. Incomplete ownership documents.
2. Additional document requests.
3. Verification discrepancies.
4. Pending committee decisions.
5. Approval rejection.
6. Multiple claimants.
7. Disputed ownership.
8. Claim received after the normal claim period.
9. Claim received after auction scheduling but before auction execution.

The system must not automatically decide ownership disputes.

Any exceptional claim must be referred to the competent authority and the vehicle must be placed on an authorized hold where necessary.

### Expected Outcome

Approved claims result in vehicle return and final handover documentation.

Rejected or unresolved claims remain traceable and proceed only according to the competent authority's decision.

---

# PHASE 08 — RTO Inspection and Vehicle Classification

**Objective:** Assess the physical condition of vehicles eligible for disposal and determine whether they qualify for the roadworthy auction process or the applicable scrap disposal process.

### Procedure

**Step 8.1 — Eligible Vehicle Consolidation**

After the claim period and resolution of relevant claims, the eligible vehicle list is prepared.

**Step 8.2 — Forwarding to Transport Department**

The consolidated vehicle details are forwarded to the concerned RTO/Transport Department.

**Step 8.3 — Inspection Scheduling**

The Transport Department arranges inspection through the authorized inspector or inspection mechanism.

**Step 8.4 — Physical Inspection**

The vehicle is physically inspected.

**Step 8.5 — Classification**

Each vehicle is classified into one of the following categories:

#### Category A — Scrap

Vehicles considered unsuitable for the roadworthy auction category are classified as scrap.

The inspector issues the applicable inspection/certification record.

These vehicles must be routed through the authorized scrap disposal procedure.

#### Category B — Roadworthy

Vehicles considered suitable for the roadworthy auction category are classified accordingly.

The inspector issues the relevant certificate.

These vehicles become eligible for the subsequent auction proposal, subject to other applicable approvals.

**Step 8.6 — Certificate Recording**

The inspection result and supporting certificate are recorded against the respective vehicle.

### RTO Inspection Information

- Vehicle ID.
- Registration number.
- Inspection date.
- Inspector identification.
- Inspection findings.
- Vehicle condition.
- Classification.
- Certificate number.
- Certificate date.
- Supporting certificate.
- Remarks.

### Classification Workflow

```text
VEHICLES FORWARDED TO RTO
          |
          v
    PHYSICAL INSPECTION
          |
          v
      CLASSIFICATION
          |
          +---------------------+
          |                     |
          v                     v
        SCRAP               ROADWORTHY
          |                     |
          v                     v
  SCRAP CERTIFICATION    ROADWORTHY CERTIFICATION
          |                     |
          v                     v
  SCRAP DISPOSAL         AUCTION PROPOSAL
```

### Important Operational Constraint

The proposed application must maintain the distinction between inspection and auction eligibility.

A roadworthy classification is not equivalent to final auction approval.

Similarly, a scrap classification must not be automatically treated as completed scrap disposal.

The actual disposal and certification requirements must follow the applicable Transport Department procedures.

---

# PHASE 09 — Final Auction Proposal and CP Approval

**Objective:** Obtain the required departmental approval for conducting an auction of eligible roadworthy vehicles.

### Procedure

**Step 9.1 — Roadworthy Vehicle Consolidation**

All vehicles classified as roadworthy are consolidated into a separate list.

**Step 9.2 — Certificate Verification**

The relevant roadworthy inspection certificates are verified.

**Step 9.3 — Auction Proposal Preparation**

A consolidated auction proposal is prepared.

It contains the relevant vehicle details and inspection references.

**Step 9.4 — Submission to Commissioner of Police**

The final proposal is forwarded to the CP for approval.

**Step 9.5 — Approval Examination**

The competent authority examines the proposal.

**Step 9.6 — Decision**

The proposal may be:

- Approved.
- Rejected.
- Returned for corrections.
- Kept pending.

**Step 9.7 — Approved Auction Vehicle List**

After approval, the vehicles are included in the authorized auction list.

### Expected Outcome

An approved list of vehicles becomes available for auction scheduling and execution.

### Important Constraint

A vehicle must not be included in an authorized auction catalogue merely because it has been classified as roadworthy.

The applicable approval and supporting-document requirements must also be satisfied.

---

# PHASE 10 — Auction Execution and Vehicle Disposal

**Objective:** Conduct the authorized auction and maintain the result and disposal records for every vehicle.

### Procedure

**Step 10.1 — Auction Creation**

An auction event is created with its corresponding identification number and phase.

**Step 10.2 — Auction Scheduling**

The auction date, venue and other relevant details are recorded.

**Step 10.3 — Vehicle Allocation**

Approved vehicles are associated with the auction event.

**Step 10.4 — Public Auction Information**

The relevant auction information and vehicle catalogue are prepared and published through authorized channels.

**Step 10.5 — Auction Execution**

The auction is conducted according to the applicable departmental procedure.

**Step 10.6 — Auction Result Recording**

The result of each individual vehicle is recorded.

Possible results:

- Sold.
- Unsold.
- Withdrawn.
- On Hold.

**Step 10.7 — Successful Bidder Recording**

For vehicles sold, the successful bidder and final bid details are recorded.

**Step 10.8 — Payment Processing**

The applicable payment and receipt details are recorded.

**Step 10.9 — Vehicle Handover**

After satisfying the applicable payment and administrative requirements, the vehicle is handed over to the successful bidder.

**Step 10.10 — Final Disposal Recording**

The vehicle's auction and handover records are completed and the vehicle lifecycle is closed.

### Auction Information

- Auction ID.
- Auction phase.
- Auction date.
- Auction venue.
- Auction notice reference.
- Vehicle ID.
- Reserve price, where applicable.
- Bidder details.
- Final bid amount.
- Payment reference.
- Payment status.
- Handover date.
- Handover acknowledgement.
- Auction proceedings.

### Expected Outcome

Every vehicle included in an auction has a recorded result and a traceable final disposition.

---

# PHASE 11 — Unsold Vehicles and Subsequent Auction Phases

**Objective:** Retain vehicles that remain unsold and process them through subsequent auction events without losing their historical information.

The department may conduct multiple auction phases during a year or at intervals determined by operational convenience.

Vehicles that remain unsold in one auction may be considered in a subsequent auction.

### Procedure

**Step 11.1 — Auction Result Evaluation**

After completion of an auction, identify vehicles that were not successfully sold.

**Step 11.2 — Unsold Vehicle Register**

Record the unsold vehicles in a separate register.

**Step 11.3 — Carry-Forward Evaluation**

Determine whether the vehicle is eligible for inclusion in the next auction phase.

**Step 11.4 — Subsequent Auction Creation**

Create the next auction phase when authorized.

**Step 11.5 — Vehicle Reallocation**

Associate eligible unsold vehicles with the subsequent auction.

**Step 11.6 — Historical Record Preservation**

Maintain the previous auction reference, result and carry-forward history.

**Step 11.7 — Repeat Auction Processing**

The vehicle proceeds through the next auction event.

### Example

Consider an auction containing 100 vehicles.

| Result | Vehicle count |
|---|---:|
| Successfully sold | 75 |
| Unsold | 20 |
| Withdrawn | 5 |
| Total | 100 |

The 75 sold vehicles proceed through payment and handover processing.

The 20 unsold vehicles remain eligible for subsequent auction consideration.

The five withdrawn vehicles are maintained separately with their withdrawal reasons and authorization references.

### Carry-Forward Information

- Vehicle ID.
- Previous auction ID.
- Previous auction phase.
- Previous auction result.
- Number of previous auction attempts.
- Carry-forward date.
- Reason for carry-forward.
- Updated reserve price, where authorized.
- Next auction phase.
- Approval/reference details.

### Important Operational Constraint

A vehicle must never receive a new identity simply because it is included in another auction.

The same permanent Vehicle ID must be maintained throughout all auction phases.

### Expected Outcome

All unsold vehicles remain available for future processing without duplication or loss of historical auction records.

---

# 5. Consolidated Workflow Representation

The complete process can be represented as follows:

```text
              VEHICLE COLLECTION
                      |
                      v
             INITIAL REGISTRATION
                      |
                      v
               TGPAU VERIFICATION
                      |
                      v
              THREE-NOTICE PROCESS
                      |
                      v
             UNCLAIMED ELIGIBILITY
                      |
                      v
             CONSOLIDATED REGISTER
                      |
                      v
               CP SUBMISSION
                      |
                      v
             PROCLAMATION ORDER
                      |
                      v
              PUBLICATION / PRESS
                      |
                      v
             SIX-MONTH CLAIM PERIOD
                      |
              +-------+--------+
              |                |
              v                v
        OWNER CLAIM        NO CLAIM /
              |            PERIOD EXPIRED
              v                |
       DOCUMENT REVIEW         |
              |                |
              v                |
       COMMITTEE REVIEW        |
              |                |
              v                |
         DCP APPROVAL          |
              |                |
        +-----+------+         |
        |            |         |
        v            v         |
     APPROVED      REJECTED    |
        |            |         |
        v            |         |
    RETURN TO PS     |         |
        |            |         |
        v            |         |
   OWNER HANDOVER    |         |
        |            |         |
        v            |         |
      CLOSED         +---------+
                               |
                               v
                         RTO INSPECTION
                               |
                        +------+------+
                        |             |
                        v             v
                       SCRAP      ROADWORTHY
                        |             |
                        v             v
                  SCRAP PROCESS   CERTIFICATION
                                      |
                                      v
                                AUCTION PROPOSAL
                                      |
                                      v
                                  CP APPROVAL
                                      |
                                      v
                                AUCTION EVENT
                                      |
                          +-----------+----------+
                          |                      |
                          v                      v
                         SOLD                  UNSOLD
                          |                      |
                          v                      v
                    PAYMENT / HANDOVER     NEXT AUCTION
                          |                      |
                          v                      |
                        CLOSED <-----------------+
```

This representation is the normal operational flow. Exceptional cases, legal holds, disputes and alternate disposal routes must be maintained separately.

---

# 6. Departmental Stakeholders and Responsibilities

The process involves multiple departments and authorities. Their responsibilities must remain distinguishable.

| Stakeholder | Primary responsibility |
|---|---|
| Traffic Police | Collection and initial processing of traffic-origin vehicles |
| Law & Order Police | Collection and initial processing of vehicles originating from police stations |
| Concerned Police Station | Vehicle registration, TGPAU verification, notices and ownership claims |
| Unclaimed Vehicles Administration | Consolidated vehicle records and proceedings |
| Unclaimed Vehicles Committee | Examination of ownership claims and recommendations/decisions within its authority |
| DCP | Required claim-related approval |
| CP Office | Proclamation and final auction-related departmental approvals |
| RTO / Transport Department | Physical inspection and vehicle classification |
| Auction Administration | Auction scheduling, results and disposal records |
| System Administrator | Application configuration, accounts and technical administration |

The exact approval hierarchy and delegation of authority must be validated against current departmental orders.

---

# 7. Core Operational Requirements

The following requirements arise directly from the departmental process.

## 7.1 Centralized Vehicle Register

Every vehicle must have a unique record that remains available throughout its entire lifecycle.

The register must support:

- Registration-number searches.
- Chassis-number searches.
- Engine-number searches.
- TR-number searches.
- Police-station-wise filtering.
- Source-department filtering.
- Lifecycle-status filtering.

## 7.2 Departmental Consolidation

The application must support consolidation of multiple vehicles into common proceedings.

Examples include:

- Unclaimed vehicle submissions.
- Proclamation lists.
- RTO forwarding lists.
- Roadworthy vehicle lists.
- Scrap vehicle lists.
- Auction proposals.
- Auction catalogues.

A consolidated proceeding must retain references to the individual vehicle records.

## 7.3 Independent Vehicle Traceability

A vehicle must be traceable at every stage.

The application must be able to answer:

- Where was the vehicle originally collected?
- Which police station registered it?
- Who verified it?
- When were the notices served?
- Was an owner response received?
- In which proclamation was it included?
- When did its claim period begin and end?
- Was a claim received?
- What was the claim decision?
- Was it inspected by RTO?
- What was its classification?
- Was it approved for auction?
- In which auction phase was it included?
- Was it sold, withdrawn or carried forward?
- What was its final disposition?

## 7.4 Document Management

The process generates numerous official records.

The application must support the association of documents with:

- Individual vehicles.
- Notice proceedings.
- Proclamation batches.
- Ownership claims.
- Committee proceedings.
- DCP approvals.
- RTO inspections.
- CP auction approvals.
- Auction events.
- Final disposal.

Documents must retain their reference numbers, dates and association with the relevant proceedings.

## 7.5 Bulk Data Operations

The application must support selecting multiple vehicles and generating consolidated outputs.

Examples:

- Select all vehicles pending proclamation.
- Select all vehicles belonging to a particular police station.
- Select vehicles included in a particular proclamation.
- Select all vehicles whose claim period has expired.
- Select roadworthy vehicles.
- Select scrap vehicles.
- Select vehicles approved for a particular auction.
- Select unsold vehicles from a previous auction.

The selected information must be exportable in the required format.

---

# 8. Reporting and Official Data Extraction Requirements

The department requires the ability to extract relevant vehicle information at different stages of the process.

The application must therefore support categorized reporting.

| Report | Purpose |
|---|---|
| Vehicle Registration Report | Newly collected vehicles |
| Traffic Vehicle Report | Vehicles originating from Traffic Police |
| Law & Order Vehicle Report | Vehicles originating from Law & Order |
| Police Station Report | Vehicles maintained by individual stations |
| Verification Report | TGPAU verification results |
| Notice Report | First, second and third notice information |
| Unclaimed Register | Vehicles eligible for unclaimed processing |
| Proclamation Report | Vehicles included in CP proceedings |
| Public Notice Report | Published proclamation information |
| Claim Report | Submitted ownership claims |
| Claim Expiry Report | Vehicles completing the prescribed claim period |
| RTO Forwarding Report | Vehicles sent for inspection |
| Scrap Vehicle Report | Vehicles classified as scrap |
| Roadworthy Report | Vehicles certified as roadworthy |
| Auction Proposal Report | Vehicles submitted for CP approval |
| Auction Catalogue | Vehicles included in an approved auction |
| Auction Results Report | Sold and unsold vehicle information |
| Carry-Forward Report | Vehicles eligible for subsequent auction phases |
| Final Disposal Report | Completed vehicle disposal records |

## 8.1 Export Formats

Depending on the purpose, the application should support:

- PDF for formal reports and proceedings.
- XLSX for departmental data processing.
- CSV for structured data exchange.

## 8.2 Dynamic Selection and Filtering

Users should be able to select the relevant category and filters rather than depending on a developer to create a new export for every reporting requirement.

The export must reflect the actual records and current authorized information.

---

# 9. Important Exceptional Scenarios

The normal workflow cannot account for every operational situation.

The following exceptions must be considered in the system requirements.

| Scenario | Operational consideration |
|---|---|
| Criminal record identified | Further clearance or investigation required |
| Verification inconclusive | Do not proceed automatically |
| Owner responds to first notice | Initiate ownership-claim processing |
| Notice delivery fails | Record failure and follow prescribed procedure |
| Owner submits incomplete documents | Request additional documents |
| Ownership disputed | Refer to competent authority |
| Multiple claimants | Maintain separate claim records |
| Claim submitted during public period | Hold vehicle from normal disposal progression until decision |
| Claim submitted after claim period | Record request and obtain departmental decision |
| Claim received after auction scheduling | Provide authorized hold or withdrawal mechanism |
| RTO inspection pending | Block auction eligibility |
| Vehicle classified as scrap | Route to appropriate scrap disposal process |
| CP rejects proposal | Record rejection and permit authorized resubmission |
| Auction unsuccessful | Preserve unsold vehicle for subsequent phase |
| Vehicle withdrawn | Maintain withdrawal reason and authorization |
| Payment incomplete | Do not mark vehicle as finally handed over |
| Vehicle handed over | Record acknowledgement and final closure |

The system must not resolve legal disputes or make discretionary departmental decisions automatically.

---

# 10. Data Integrity and Record-Keeping Considerations

The system must preserve the integrity of the vehicle's complete history.

The following principles apply to the departmental workflow.

### 10.1 Permanent Vehicle Identity

A vehicle must retain the same Vehicle ID across:

- Police station registration.
- Verification.
- Notices.
- Unclaimed classification.
- Proclamation.
- Ownership claims.
- RTO inspection.
- Auction approval.
- Multiple auction phases.
- Final disposal.

### 10.2 Historical Proceedings

Previous departmental decisions must remain accessible even after a vehicle changes status.

For example, when an unsold vehicle is moved into the second auction phase, its first auction result must remain available.

### 10.3 Approval Traceability

Every significant departmental approval must have:

- Responsible authority.
- Reference number.
- Decision date.
- Decision outcome.
- Supporting document.
- Remarks, where applicable.

### 10.4 Physical Custody Tracking

The application must maintain the vehicle's current custody location.

This is particularly important when vehicles move between:

- Police stations.
- Designated storage locations.
- RTO inspection facilities.
- Auction venues.
- Authorized scrap facilities.
- Successful bidders or verified owners.

### 10.5 Audit History

Changes to important records must be traceable.

The system must retain who performed an operation, when it occurred, what changed and the relevant reason.

---

# 11. Scope Boundaries and Assumptions

This case study describes the operational workflow communicated for the Hyderabad City Police project and supplements it with publicly available procedural references.

The following distinctions must be maintained.

### A. Existing Departmental Process

The following are based on the departmental scenario described for this project:

- Vehicle collection through Traffic and Law & Order.
- Initial storage at respective police stations.
- TGPAU verification.
- Three notices with one-week intervals.
- Consolidated unclaimed vehicle processing.
- Submission to CP.
- Proclamation and public press note.
- Six-month ownership-claim opportunity.
- Ownership claim processing through the concerned police station, committee and DCP.
- RTO classification into scrap and roadworthy categories.
- CP approval of the final auction list.
- Multiple auction phases.
- Carry-forward of unsold vehicles.

### B. Proposed Application Requirements

The following are system requirements derived from the process:

- Unique Vehicle ID.
- Centralized vehicle register.
- Separate departmental and custody attributes.
- Individual notice history.
- Automated deadline tracking.
- Proclamation batch management.
- Independent ownership claim records.
- RTO inspection certificates.
- Auction batch management.
- Unsold vehicle carry-forward.
- Dynamic report generation.
- Document repository.
- Role-based access.
- Audit trail.

### C. Matters Requiring Departmental Confirmation

The following must be confirmed before implementing them as mandatory legal or business rules:

1. Exact statutory provision and authority applicable to each vehicle category.
2. Whether all vehicle categories follow the same proclamation and disposal route.
3. Whether the three-notice procedure applies uniformly to all categories.
4. Whether the one-week interval is calculated from notice issuance or actual service.
5. The exact event from which the six-month claim period begins.
6. Whether additional response periods apply after the third notice.
7. The prescribed procedure for claims received after the six-month period.
8. Exact committee composition and approval hierarchy.
9. The role of DCP and CP in different categories of decisions.
10. Applicable RTO inspection standards and certification format.
11. Scrap disposal procedure and authorized facilities.
12. Reserve-price determination and auction rules.
13. Payment deadlines and bidder handover requirements.
14. The conditions for carrying forward unsold vehicles.
15. The applicable record-retention and data-access policies.

These items must not be converted into hard-coded legal rules without confirmation.

---

# 12. Publicly Available Legal and Departmental References

The following sources provide relevant public context for the process.

They should be treated as supporting references, not as substitutes for current departmental orders, legal opinions or the actual internal SOP.

## 12.1 Hyderabad City Police — Official Proclamation / Press Note

An official Hyderabad City Police press note dated February 2024 records a proposal to dispose of 2,039 abandoned/unclaimed vehicles through public auction.

The notice refers to Section 7 of the Hyderabad (Metropolitan Area) Police Act, 2004 read with Section 40 of the Hyderabad City Police Act.

It invites persons having ownership or hypothecation interests to submit claims within six months from the date of proclamation.

Source:

https://hyderabadpolice.gov.in/assets/news/2024/02Feb/15022024.pdf

## 12.2 Hyderabad City Police — Unclaimed Vehicles Portal

The official Hyderabad City Police website provides an unclaimed vehicles section containing published vehicle lists and notices from different dates.

This demonstrates the existing public-facing publication mechanism that the proposed application may need to support through approved exports and publication records.

Source:

https://hyderabadpolice.gov.in/unclaimed_veh.html

## 12.3 Bharatiya Nagarik Suraksha Sanhita, 2023 — Section 503

Section 503 addresses the procedure by police upon seizure of property.

It provides for orders concerning disposal, delivery to the person entitled to possession, custody and proclamation where the rightful person cannot be ascertained.

Subsection (2) contains a six-month period from the date of proclamation for a person to establish a claim in the circumstances covered by that provision.

Source:

https://www.cytrain.ncrb.gov.in/staticpage/web_pages/ChaptersBNSS.html

The applicability of this provision must be assessed for the particular seizure and case-property category. It should not automatically replace or be conflated with the Hyderabad City Police proclamation process described in the official press note.

## 12.4 Ministry of Home Affairs — BPR&D Malkhana Management System

The Bureau of Police Research and Development provides a Malkhana Management System reference document describing the management and disposal of property maintained in police custody.

Its vehicle-related flowcharts distinguish between:

- Vehicles associated with established criminal cases.
- Vehicles without established criminal-case references.
- Vehicles seized by other departments.
- Situations involving established or unidentified rightful claimants.
- Situations requiring court orders for release or disposal.

This reference is relevant because it demonstrates that not every vehicle held by a police station should automatically enter the same abandoned-vehicle auction workflow.

Source:

https://bprd.mha.gov.in/uploads/pdf/Final%20Malkhana%20Management%20System.pdf

## 12.5 Government of India — Motor Vehicles Act and BNSS References

A Lok Sabha answer from the Ministry of Road Transport and Highways identifies relevant provisions concerning abandoned and impounded vehicles, including:

- Section 127 of the Motor Vehicles Act, 1988.
- Sections 25–27 of the Police Act, 1861.
- Sections 497, 498, 503 and 504 of the BNSS, 2023.
- Relevant provisions of the Motor Vehicles (Registration and Functions of Vehicle Scrapping Facility) Rules, 2021.

It also notes that disposal of vehicles held by police authorities is primarily within the domain of the respective State/UT authorities, subject to applicable law.

Source:

https://sansad.in/getFile/lsapps/loksabhaquestions/annex/186/AU770_5wCyYC.pdf?source=lsapps

## 12.6 Telangana Transport Department — Auction Procedures

The Telangana Transport Department publishes auction notices for seized and unclaimed vehicles.

Its public auction information distinguishes between scrap vehicles and serviceable vehicles.

Source:

https://www.transport.telangana.gov.in/html/news.html

## 12.7 Telangana Transport Department — Ownership Transfer After Public Auction

The Transport Department provides information regarding ownership transfer under Rule 57 of the Central Motor Vehicles Rules, 1989.

It describes the documentation required for transfer of ownership of vehicles purchased through public auction.

This is relevant to the final vehicle handover and post-auction documentation process.

Source:

https://www.transport.telangana.gov.in/html/registration-ownershiptransfer-auction.html

---

# 13. Final Case Study Summary

The proposed Unclaimed Vehicle Auction Management System must represent a multi-departmental operational process with several independent but interconnected stages.

The fundamental process begins when a vehicle is brought under police custody and registered by the concerned authority.

It then proceeds through vehicle verification, the prescribed notice process and unclaimed classification.

Eligible vehicles are consolidated for departmental proceedings and proclamation. Following the applicable public claim period, ownership claims are processed through the concerned police station and competent authorities.

Vehicles that remain eligible for disposal are forwarded for Transport Department inspection and classified as scrap or roadworthy.

Roadworthy vehicles proceed through the required CP approval and auction process.

Vehicles successfully auctioned are closed after the applicable payment and handover procedures. Vehicles remaining unsold are maintained for subsequent auction phases without creating duplicate records.

The system must preserve the complete history of every vehicle, its custody, notices, verification records, proceedings, claims, inspection certificates, approvals and auction outcomes.

**The central principle of this project is to maintain one continuous, traceable vehicle record while supporting multiple departmental workflows, consolidated proceedings and repeated auction cycles.**

The application must reflect the actual departmental process, enforce authorized procedural transitions, support exceptions and produce accurate departmental records whenever required.

---

**End of Case Study**

**Document Status:** Functional Case Study — Initial Requirements Baseline

**Implementation Note:** This document defines the operational context and expected departmental lifecycle. Detailed technical architecture, database design, UI implementation strategy, workflow-engine design, recommended engineering practices and phased development procedures should be maintained in separate project documents.