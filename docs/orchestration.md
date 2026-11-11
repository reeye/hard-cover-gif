# Agent orchestration

Agents communicate through GitHub issues. An `agent:*` label routes a task to
the next agent, and a `state:*` label tracks its progress.

## Workflow

```mermaid
flowchart TD
    S([Stakeholder]) -->|vision and answers| PO[Product Owner]
    PO -->|"agent:planner<br/>state:ready-for-planning"| PL[Planner]
    PL -->|"user-facing task<br/>agent:ui-designer"| UX[UI/UX Designer]
    PL -->|"other task<br/>agent:technical-designer"| TD[Technical Designer]
    UX -->|agent:technical-designer| TD
    TD -->|agent:implementer| IM[Implementer]
    IM -->|"pull request<br/>agent:reviewer"| RV[Reviewer]
    RV -->|"changes requested<br/>agent:implementer"| IM
    RV -->|"approved<br/>agent:integrator"| IN[Integrator]
    IN -->|"state:dev-verified<br/>roadmap update"| PL
    IN -->|"failure: follow-up issue<br/>or return to role"| PL
    PO -.->|"question or answer<br/>in the goal issue"| S
    UX -.->|unclear user need| PO
    TD -.->|unclear intent| PO
    TD -.->|user-facing choice| UX
```

## Artifacts

```mermaid
flowchart LR
    PO[Product Owner] --> A1["docs/product/<br/>product-goal.md"]
    PL[Planner] --> A2["docs/plan/roadmap.md<br/>epic and task issues"]
    UX[UI/UX Designer] --> A3["docs/ux/"]
    TD[Technical Designer] --> A4["docs/architecture/<br/>docs/adr/<br/>docs/design/"]
    IM[Implementer] --> A5["source code, tests,<br/>README.md, pull request"]
    RV[Reviewer] --> A6["review record on<br/>pull request and issue"]
    IN[Integrator] --> A7["integration record<br/>docs/operations/<br/>docs/screenshots/<br/>CHANGELOG.md"]
    OA[Outcome Assessor] --> A8["docs/feedback/<br/>outcomes.md"]
    IMP[Improver] --> A9["docs/feedback/<br/>changes.md"]
```

## Feedback loop

```mermaid
flowchart LR
    W["Completed tasks, pull requests,<br/>checks, deployments"] --> OA[Outcome Assessor]
    OA -->|"agent:improver<br/>measured outcomes"| IMP[Improver]
    IMP -->|profile change pull request| S([Stakeholder approval])
    S -->|approved change| P[Agent profiles]
    P -.->|later outcomes compared| OA
```

## Delivery path of one task

```mermaid
sequenceDiagram
    participant IM as Implementer
    participant RV as Reviewer
    participant IN as Integrator
    participant D as Dev environment
    participant I as Task issue
    IM->>RV: pull request with checks and acceptance-criteria evidence
    RV->>IN: approved review record for the reviewed commit
    IN->>IN: merge after required checks pass
    IN->>D: deploy
    IN->>D: verify each acceptance criterion in the browser
    IN->>IN: refresh docs/screenshots/ (commit changed pages only)
    IN->>I: completion comment with screenshots
    IN->>I: state:dev-verified
```
