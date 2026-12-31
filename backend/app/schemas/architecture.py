"""Validation for the architecture model and its typed trace endpoints."""

import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.schemas.common import InputModel

Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
Detail = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
NodeKind = Literal["actor", "ui", "service", "module", "datastore", "external_system"]
DiagramView = Literal["business", "technical"]


class TraceArtifact(InputModel):
    model_config = ConfigDict(extra="forbid")

    id: uuid.UUID
    name: Label
    requirement_version_ids: list[uuid.UUID] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def unique_trace_targets(self):
        if len(set(self.requirement_version_ids)) != len(self.requirement_version_ids):
            raise ValueError("Each requirement version may be linked only once per artifact.")
        return self


class ArchitectureNode(TraceArtifact):
    kind: NodeKind
    responsibility: Detail


class ArchitectureConnection(InputModel):
    model_config = ConfigDict(extra="forbid")

    source_id: uuid.UUID
    target_id: uuid.UUID
    label: Label


class PlannedTest(TraceArtifact):
    procedure: Detail
    expected_result: Detail


class ArchitectureModel(InputModel):
    model_config = ConfigDict(extra="forbid")

    schema_version: Literal[1] = 1
    nodes: list[ArchitectureNode] = Field(min_length=1, max_length=100)
    connections: list[ArchitectureConnection] = Field(default_factory=list, max_length=200)
    tests: list[PlannedTest] = Field(default_factory=list, max_length=100)

    @model_validator(mode="after")
    def validate_endpoints(self):
        node_ids = {node.id for node in self.nodes}
        test_ids = {test.id for test in self.tests}
        if (
            len(node_ids) != len(self.nodes)
            or len(test_ids) != len(self.tests)
            or node_ids & test_ids
        ):
            raise ValueError("Each component and test must have a unique ID.")
        edges = set()
        for edge in self.connections:
            if edge.source_id not in node_ids or edge.target_id not in node_ids:
                raise ValueError("Both ends of a connection must be components in this revision.")
            key = (edge.source_id, edge.target_id, edge.label)
            if key in edges:
                raise ValueError("Repeated connection.")
            edges.add(key)
        return self


class SaveArchitectureRevision(InputModel):
    model_config = ConfigDict(extra="forbid")

    baseline_id: uuid.UUID
    expected_revision: int = Field(ge=0)
    model: ArchitectureModel


class RevisionSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    baseline_id: uuid.UUID
    number: int
    hash: str
    reviewed_by_id: uuid.UUID
    created_at: datetime


class RevisionResponse(RevisionSummary):
    model: ArchitectureModel


class TraceArtifactRef(BaseModel):
    id: uuid.UUID
    name: str


class RequirementCoverage(BaseModel):
    version_id: uuid.UUID
    key: str
    version_number: int
    text: str
    acceptance_criterion: str
    components: list[TraceArtifactRef]
    planned_tests: list[TraceArtifactRef]


class CoverageResponse(BaseModel):
    revision_id: uuid.UUID
    baseline_id: uuid.UUID
    test_covered_count: int
    requirement_count: int
    requirements: list[RequirementCoverage]
