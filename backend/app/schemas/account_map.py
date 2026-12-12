"""Portable homepage map snapshots, independent of project baselines."""

from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.schemas.architecture import Detail, Label, NodeKind

MapId = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]{1,80}$")]
Coordinate = Annotated[float, Field(ge=-28, le=28, allow_inf_nan=False)]


class MapArtifact(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: MapId
    name: Label
    requirement_version_ids: list[MapId] = Field(max_length=100)


class MapComponent(MapArtifact):
    kind: NodeKind
    responsibility: Detail


class MapTest(MapArtifact):
    procedure: Detail
    expected_result: Detail


class MapConnection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source_id: MapId
    target_id: MapId
    label: Label


class MapPosition(BaseModel):
    model_config = ConfigDict(extra="forbid")

    x: Coordinate
    z: Coordinate


class MapSnapshot(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_version: Literal[1] = 1
    nodes: list[MapComponent] = Field(min_length=1, max_length=100)
    connections: list[MapConnection] = Field(max_length=200)
    tests: list[MapTest] = Field(max_length=100)
    layout: dict[MapId, MapPosition] = Field(max_length=100)

    @model_validator(mode="after")
    def validate_map(self):
        node_ids = {node.id for node in self.nodes}
        test_ids = {test.id for test in self.tests}
        if (
            len(node_ids) != len(self.nodes)
            or len(test_ids) != len(self.tests)
            or node_ids & test_ids
        ):
            raise ValueError("Components and tests need unique IDs.")
        if not node_ids.issuperset(self.layout):
            raise ValueError("Every position must belong to a component on the map.")
        edges = set()
        for edge in self.connections:
            if edge.source_id not in node_ids or edge.target_id not in node_ids:
                raise ValueError("Both ends of a connection must be on the map.")
            key = (edge.source_id, edge.target_id, edge.label)
            if key in edges:
                raise ValueError("Repeated connection.")
            edges.add(key)
        return self


class SaveAccountMap(BaseModel):
    model_config = ConfigDict(extra="forbid")

    account_id: UUID
    expected_version: int = Field(ge=0, lt=2**31 - 1)
    map: MapSnapshot


class AccountMapResponse(BaseModel):
    account_id: UUID
    version: int
    map: MapSnapshot | None
